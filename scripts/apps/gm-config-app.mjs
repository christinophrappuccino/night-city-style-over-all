/**
 * gm-config-app.mjs — GM Config & Tuning (M3/M5): no-code formula tuning + config
 * mgmt + the sc.* → flags migrator.
 *
 * Three tabs:
 *  · Tuning — a curated set of the most-used formula dials (§18.3) as number inputs.
 *    Save writes a SPARSE overlay (only knobs changed from default) to the TUNABLES
 *    setting; getTunables() deep-merges it over the defaults. Untouched knobs keep
 *    tracking future default changes. Full per-config form editors are later (M9).
 *  · Data — the style config blobs (districts, factions, …): reset-to-seed + export.
 *  · (Migration — the scoped sc.* → styleData migrator; since 2026-11-13 only through api.migration.migrateScItems) (M5, §5.4 Migration 002):
 *    pick a scope (everything / world items / actor items / one folder / one actor),
 *    dry-run for a report, then convert. Conversion is non-destructive (AEs stay,
 *    flags win via D4 dual-read) and changes storage, never reads.
 *
 * Extends FormApplication so it can be a registerMenu target, but uses its own Save
 * flow (reads inputs by data-knob) rather than the submit pipeline — version-robust.
 *
 * Spec: SC-Module-Architecture-Guide.md §14.1, §14.2, §18.2, §18.5, §5.4, §6 M5
 */

import { MODULE_ID, SETTINGS } from "../constants.mjs";
import { DataStore } from "../data/data-store.mjs";
import { CONFIGS } from "../config/index.mjs";
import { TUNABLES_DEFAULTS, getTunables } from "../config/tunables.mjs";
import { SCORING_PRESETS, getPreset, matchPreset, flattenTunables, mergeKnobEdits, countLeaves, getByPath as presetGetByPath } from "../config/presets.mjs";
import { NCSOA_DIALOG } from "./components/register.mjs";
import { getEngineConfig } from "../services/engine-config.mjs";
import { rivalryPairs, areRivals, setRivalry } from "../services/faction-matrix.mjs";
import { getCustomContent, saveEntries, revertEntry, builtInMap, newKeyFor } from "../services/custom-content.mjs";
import { importPack, removePack, exportHomebrew, importedPacks } from "../services/content-pack-io.mjs";
import { packOffers } from "../services/content-pack-registry.mjs";
import { validatePack, packCounts } from "../services/content-pack.mjs";
import { humanize } from "../config/style-tab-schema.mjs";
import { enhancePickers } from "./components/picker.mjs";
import { formatStyleName } from "../engine/recommendations.mjs";
import { STYLE_KEYS } from "../constants.mjs";

const FACTION_EDITOR = `modules/${MODULE_ID}/templates/dialogs/faction-editor.hbs`;
const CHROME_OPTIONS = [
  ["", "Their archetype's default"], ["visible_chrome", "Visible chrome"], ["hidden_chrome", "Hidden chrome"],
  ["bioware", "Bioware"], ["fashionware", "Fashionware"],
];
/** Plain-words names for the fields a GM edit can touch (the "changed:" line on the Factions tab). */
const FIELD_WORDS = {
  label: "name", archetype: "reads as", description: "description", disguiseDifficulty: "hard to fake", identifiers: "street look",
  rivals: "rivals", allies: "allies", styleModifiers: "style", palette: "colours", chromeOverride: "chrome",
  chromeWeightMod: "chrome weight", costOverride: "spend", armorMod: "armour", signature: "street signs",
};
const esc = (v) => foundry.utils.escapeHTML?.(String(v)) ?? String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
import { glossary } from "../engine/metrics.mjs";
import { bakeAll, unbakeAll } from "../services/icon-bake.mjs";
import { nameSlot } from "../engine/slot-defaults.mjs";
import { dualReadStyleData } from "../data/sc-keys.mjs";
import { patchStyleData } from "../data/flags.mjs";
import { renderTpl, saveFile } from "../compat.mjs";
import { CSV_SETS, csvSetList, exportCsv, planCsv, applyCsv } from "../services/csv-io.mjs";
import { cleanSignature, signatureSummary, SIGNATURE_CHROME } from "../engine/signature.mjs";
import { SC_SLOTS } from "../constants.mjs";
import { getUniforms } from "../services/uniforms.mjs";
import { LIBRARY, fieldsOf, wearers } from "./components/library-kinds.mjs";
import { getShops, stockCprShop, shopRollTable } from "../services/shops.mjs";
import { getTrends } from "../services/trends.mjs";
import { cprShops } from "../data/cpr-adapter.mjs";
import { openRecordEditor } from "./components/record-editor.mjs";

/** Content packs on offer: the module's own and those add-on modules register (services/content-pack-registry.mjs). */
const packsOnOffer = () => packOffers(importedPacks(), (id) => (id === MODULE_ID ? null : game.modules.get(id)?.title ?? id));

/** The editable lists: what each tab shows, its words and its buttons (2026-11-13). */
const SUBTABS = {
  clothing: [["items", "Clothing", "fa-shirt"], ["brands", "Brands", "fa-tag"], ["shops", "Shops", "fa-store"], ["trends", "Trends", "fa-fire"]],
  places: [["venues", "Venues", "fa-door-open"], ["districts", "Districts", "fa-city"]],
  factions: [["factions", "Factions", "fa-handshake-slash"], ["types", "Types", "fa-masks-theater"], ["uniforms", "Uniforms", "fa-shirt"]],
};
const LIB_UI = {
  items: { title: "Clothing", intro: "Every clothing item in the world, in the sidebar and on characters. Quick edit one, or tick several and edit them together. Things marked with ? are the module's guess.", empty: "No clothing in this world yet." },
  brands: { title: "Brands", intro: "Every brand the module knows. Make your own, or change one; your changes are kept apart from the built-ins.", newLabel: "New brand", empty: "No brands." },
  shops: { title: "Shops", intro: "Shops and what they stock.", newLabel: "New shop", empty: "No shops yet." },
  trends: { title: "Trends", intro: "What's in fashion right now changes prices by style.", newLabel: "New trend", empty: "No trends yet." },
  venues: { title: "Venues", intro: "Doors and their rules: the dress code, who's unwelcome, and the tones the crowd likes or notices. A venue without its own taste borrows its district's.", newLabel: "New venue", empty: "No venues." },
  districts: { title: "Districts", intro: "Each district's styles, colours, who runs it, and its usual register and taste.", newLabel: "New district", empty: "No districts." },
  types: { title: "Types", intro: "What the street reads people as. Change a type's style mix, chrome, spend and how it dresses (register, tones, telling garments), make your own, or set a whole family's defaults.", newLabel: "New type", empty: "No types." },
  uniforms: { title: "Uniforms", intro: "Looks that read as a group's uniform.", newLabel: "New uniform", empty: "No uniforms yet." },
  toneSources: { title: "Tone guesses", intro: "Pieces without their own tones get these. One piece adds at most a couple of points to a tone.", empty: "" },
  districtKinds: { title: "Kinds of district", intro: "", empty: "" },
};

// Curated dials. group → knobs[{path, label, step}]. path is a dot-path into tunables.
const TUNING_SCHEMA = [
  // Design pass 2: the RED-rules dials first, in plain words.
  { group: "Spotting and threat", knobs: [
    { path: "red.spotDv.COLD", label: "Spot DV when cold", hint: "Picking out someone with no heat" },
    { path: "red.spotDv.WARM", label: "Spot DV when warm", hint: "A little heat" },
    { path: "red.spotDv.HOT", label: "Spot DV when hot", hint: "Drawing eyes" },
    { path: "red.spotDv.BLAZING", label: "Spot DV when blazing", hint: "The hottest look in the room" },
    { path: "red.threat.facedownFromBand", label: "Facedown bonus from band", hint: "0 low · 1 moderate · 2 high · 3 extreme" },
    { path: "red.recognised.onSightRep", label: "Known on sight from Rep", hint: "RED core p.193 says 7" },
  ] },
  { group: "Fit", knobs: [
    { path: "red.fit.styleFitsAt", label: "Style fits the street at", hint: "District style score for a +1" },
    { path: "red.fit.styleOutAt", label: "Style stands out at", hint: "District style score that sticks out" },
    { path: "red.fit.standsOutPenalty", label: "Stands-out penalty", hint: "Only when the setting is 'flat penalty'" },
    { path: "red.fit.dvStep", label: "Stands-out DV step", hint: "Only when the setting is 'DV step'" },
  ] },
  { group: "Heat", knobs: [
    { path: "heat.styleOutlierMultiplier", label: "Style outlier × " },
    { path: "heat.chrome.threshold", label: "Chrome heat starts at %" },
    { path: "heat.chrome.ratePerPct", label: "Chrome heat per % over", step: 0.1 },
    { path: "heat.coolPerPoint", label: "COOL reduces heat per point" },
    { path: "heat.levels.warm", label: "WARM threshold" },
    { path: "heat.levels.hot", label: "HOT threshold" },
    { path: "heat.levels.blazing", label: "BLAZING threshold" },
  ] },
  { group: "Danger", knobs: [
    { path: "danger.tiers.moderate", label: "MODERATE threshold" },
    { path: "danger.tiers.high", label: "HIGH threshold" },
    { path: "danger.tiers.extreme", label: "EXTREME threshold" },
    { path: "danger.coolMasking.threshold", label: "Composure masking needs COOL ≥" },
    { path: "danger.coolMasking.perPointOver5", label: "Masking per COOL over 5", step: 0.5 },
  ] },
  { group: "Disguise", knobs: [
    { path: "disguise.difficulty.floor", label: "Difficulty floor ×", step: 0.05 },
    { path: "disguise.difficulty.perLevel", label: "Difficulty per level", step: 0.05 },
    { path: "disguise.labels.convincing", label: "CONVINCING ≥" },
    { path: "disguise.labels.passable", label: "PASSABLE ≥" },
    { path: "disguise.labels.risky", label: "RISKY ≥" },
  ] },
  { group: "Crew", knobs: [
    { path: "crew.synergy.labels.tight", label: "TIGHT UNIT ≥" },
    { path: "crew.synergy.labels.legendary", label: "LEGENDARY ≥" },
    { path: "crew.danger.tiers.high", label: "Crew danger HIGH ≥" },
  ] },
  { group: "Scene", knobs: [
    { path: "scene.powerScore.repWeight", label: "Power: reputation weight" },
    { path: "scene.powerScore.coolWeight", label: "Power: COOL weight" },
  ] },
];

const getByPath = (obj, path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
function setByPath(obj, path, value) {
  const keys = path.split(".");
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (typeof cur[keys[i]] !== "object" || cur[keys[i]] == null) cur[keys[i]] = {};
    cur = cur[keys[i]];
  }
  cur[keys[keys.length - 1]] = value;
}

export class GMConfigApp extends FormApplication {
  constructor(options = {}) {
    super({}, options);
    this.currentTab = "tuning";
    this.tuningView = "common";      // M9.4a — "common" (curated) | "full" (every dial)
    this.tuningSearch = "";          // full-view path filter (DOM, keeps focus)
    this.presetPick = null;          // the preset selected in the bar (not yet applied)
    this.matrixFaction = null;       // §14.7 — the faction whose rivals are being edited
    this.sub = { clothing: "items", places: "venues", factions: "factions" }; // 2026-11-13: each tab's view
    this.libState = {};              // per list: search, filter chip, dropdown filters, sort, picked rows
    this.matrixSearch = "";
  }

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: "ncsoa-config",
      classes: ["ncsoa", "ncsoa-config"],
      template: `modules/${MODULE_ID}/templates/gm-config.hbs`,
      title: "Style Over All — Config & Tuning",
      width: 760,
      height: 780,
      resizable: true,
      closeOnSubmit: false,
      submitOnChange: false,
    });
  }

  getData() {
    const effective = getTunables();
    const groups =
      this.tuningView === "full" ? this._fullGroups(effective) : this._commonGroups(effective);
    const overlay = this._overlay();
    // Legacy registry blobs (schema < 3) aren't read any more; Custom Content holds the GM's versions.
    const configs = CONFIGS.filter((c) => !c.legacy)
      .map((c) => ({ key: c.key, name: c.journal.replace(/^Style Checker - /, ""), schema: this._schemaOf(c.key) }));
    return {
      tabs: [
        { id: "tuning", label: "Tuning", icon: "fa-sliders", active: this.currentTab === "tuning" },
        { id: "clothing", label: "Clothing", icon: "fa-shirt", active: this.currentTab === "clothing" },
        { id: "places", label: "Places", icon: "fa-city", active: this.currentTab === "places" },
        { id: "data", label: "Config Data", icon: "fa-database", active: this.currentTab === "data" },
        { id: "factions", label: "Factions", icon: "fa-handshake-slash", active: this.currentTab === "factions" },
        { id: "help", label: "Help", icon: "fa-circle-question", active: this.currentTab === "help" },
      ],
      tab: this.currentTab,
      isTuning: this.currentTab === "tuning",
      isData: this.currentTab === "data",
      isFactions: this.currentTab === "factions",
      isClothing: this.currentTab === "clothing",
      isPlaces: this.currentTab === "places",
      sub: SUBTABS[this.currentTab] ? { tabs: SUBTABS[this.currentTab].map(([id, label, icon]) => ({ id, label, icon, on: this.sub[this.currentTab] === id })) } : null,
      lib: (() => { const v = this.sub[this.currentTab]; return SUBTABS[this.currentTab] && LIBRARY[v] ? this._libraryContext(v) : null; })(),
      wearers: this.currentTab === "clothing" && this.sub.clothing === "items" ? wearers() : null,
      libTone: this.currentTab === "tuning" ? this._libraryContext("toneSources") : null,
      libKinds: this.currentTab === "tuning" ? this._libraryContext("districtKinds") : null,
      isHelp: this.currentTab === "help",
      groups,
      hasOverrides: Object.keys(overlay).length > 0,
      overrideCount: this._countLeaves(overlay),
      tuning: this.currentTab === "tuning" ? this._tuningContext(overlay) : null,
      words: this.currentTab === "tuning" ? this._wordsContext() : null,
      configs,
      matrix: this.currentTab === "factions" ? this._matrixData() : null,
      yours: this.currentTab === "factions" ? this._yourFactionsData() : null,
      packs: this.currentTab === "data" ? importedPacks().map((p) => ({ ...p, summary: Object.entries(p.counts ?? {}).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(" · ") })) : null,
      keepMine: this.packKeepMine !== false,
      bundledPacks: this.currentTab === "data" ? packsOnOffer() : null,
      iconCheck: this.iconCheck ?? "",
      garmentCheck: this.garmentCheck ?? null,
      badges: (() => { let on = {}; try { on = game.settings.get(MODULE_ID, SETTINGS.GARMENT_BADGES) ?? {}; } catch { on = {}; } const L = { condition: "Worn, damaged, bloodied", tailored: "Tailored", brand: "Brand piece", faction: "Faction gear", armor: "Armour" }; return Object.keys(L).map((k) => ({ key: k, label: L[k], on: on[k] !== false })); })(),
      iconLook: (() => { try { return game.settings.get(MODULE_ID, SETTINGS.GARMENT_ICON_STYLE) === "flat" ? "Flat" : "Detailed"; } catch { return "Detailed"; } })(),
      csvSets: this.currentTab === "data" ? csvSetList().map((s) => ({ ...s, selected: s.key === (this.csvSet ?? "gates") })) : null,
      glossary: this.currentTab === "help" ? { entries: glossary(getTunables(), getEngineConfig()) } : null,
    };
  }

  // ── Tuning Panel (M9.4a: §18.2 tier 2 full coverage + §18.4 D6=B presets) ───

  /** The curated everyday dials (the M3 schema, unchanged). */
  _commonGroups(effective) {
    return TUNING_SCHEMA.map((g) => ({
      group: g.group,
      knobs: g.knobs.map((k) => {
        const value = getByPath(effective, k.path);
        const def = getByPath(TUNABLES_DEFAULTS, k.path);
        return { path: k.path, label: k.label, hint: k.hint ?? null, step: k.step || 1, value, modified: value !== def, def };
      }),
    }));
  }

  /** EVERY numeric dial, auto-generated from the defaults tree (§18.3 full inventory). */
  _fullGroups(effective) {
    const byGroup = new Map();
    for (const { path } of flattenTunables(TUNABLES_DEFAULTS)) {
      const group = path.split(".")[0];
      const def = presetGetByPath(TUNABLES_DEFAULTS, path);
      const value = presetGetByPath(effective, path);
      if (!byGroup.has(group)) byGroup.set(group, []);
      byGroup.get(group).push({
        path,
        label: path.slice(group.length + 1),
        labelLower: path.toLowerCase(),
        step: Number.isInteger(def) ? 1 : 0.05,
        value,
        def,
        modified: value !== def,
      });
    }
    return [...byGroup.entries()].map(([group, knobs]) => ({ group, knobs, full: true }));
  }

  /** Preset bar context: derived active preset, pick, blurb. */
  _tuningContext(overlay) {
    const activeKey = matchPreset(overlay);
    const pick = this.presetPick ?? activeKey ?? "phase82";
    const picked = getPreset(pick);
    return {
      viewFull: this.tuningView === "full",
      search: this.tuningSearch,
      activeKey,
      isCustom: activeKey === null,
      presets: SCORING_PRESETS.map((p) => ({
        key: p.key,
        label: p.label,
        selected: p.key === pick,
        active: p.key === activeKey,
      })),
      pickBlurb: picked?.blurb ?? "",
      pickIsActive: pick === activeKey,
    };
  }

  /** Apply a scoring preset: its overlay REPLACES the GM's tunables overlay. */
  async _applyPreset(key) {
    const preset = getPreset(key);
    if (!preset) return;
    const confirmed = await Dialog.confirm({
      options: NCSOA_DIALOG,
      title: `Apply "${preset.label}"?`,
      content: `<p><strong>${preset.label}</strong> — ${preset.blurb}</p><p>This replaces your current tuning overrides (${this._countLeaves(this._overlay())} active). Edit any dial afterwards to fork it into a custom philosophy.</p>`,
    });
    if (!confirmed) return;
    await DataStore.set(SETTINGS.TUNABLES, foundry.utils.deepClone(preset.overlay));
    this.presetPick = null;
    ui.notifications?.info(`Scoring preset applied: ${preset.label}.`);
    this.render(false);
  }

  // ── Faction matrix (§14.7, M9.3e) ───────────────────────────────────────────

  /** The LIVE factions map (setting-backed, seed fallback). */
  _factions() {
    return getEngineConfig().factions?.FACTIONS ?? {};
  }

  _matrixData() {
    const factions = this._factions();
    const keys = Object.keys(factions).sort((a, b) =>
      (factions[a].label || a).localeCompare(factions[b].label || b)
    );
    const selected = this.matrixFaction && factions[this.matrixFaction] ? this.matrixFaction : keys[0];
    const pairs = rivalryPairs(factions);
    return {
      pairs,
      pairCount: pairs.length,
      options: keys.map((k) => ({ key: k, label: factions[k].label || k, selected: k === selected })),
      selectedKey: selected,
      selectedLabel: factions[selected]?.label || selected,
      search: this.matrixSearch,
      rivals: keys
        .filter((k) => k !== selected)
        .map((k) => ({
          key: k,
          label: factions[k].label || k,
          labelLower: (factions[k].label || k).toLowerCase(),
          rival: areRivals(factions, selected, k),
        })),
    };
  }

  /** Toggle one rivalry pair symmetrically; both sides save into the GM's custom content. */
  async _toggleRivalry(aKey, bKey, on) {
    const factions = foundry.utils.deepClone(this._factions());
    const next = setRivalry(factions, aKey, bKey, on);
    await saveEntries("factions", { [aKey]: next[aKey], [bKey]: next[bKey] });
    this.render(false);
  }

  // ── Your factions: homebrew + edits over the built-ins (schema 3) ───────────

  _yourFactionsData() {
    const live = this._factions();
    const archDefs = getEngineConfig().factions?.FACTION_ARCHETYPES ?? {};
    const builtIns = builtInMap("factions");
    const custom = getCustomContent().factions ?? {};
    // Every faction (2026-11-12): the GM's own and changed ones, and the untouched built-ins, searchable and sortable.
    const keys = [...new Set([...Object.keys(live), ...Object.keys(custom)])];
    const rows = keys.map((key) => {
      const v = key in custom ? custom[key] : undefined;
      const status = v === undefined ? "builtin" : v === null ? "hidden" : builtIns[key] ? "edited" : "homebrew";
      const f = live[key] ?? builtIns[key] ?? {};
      return {
        key, status,
        initials: String(v?.label || builtIns[key]?.label || key).split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(),
        palette: (f.palette ?? []).slice(0, 3),
        avColor: f.palette?.[0] ?? null,
        identifiers: f.identifiers ?? null,
        sigCheck: !!(f.signature?.guessed?.length && !f.signature?.reviewed),
        stamp: status === "builtin" ? { word: "BUILT-IN", kind: "even", sm: true }
          : v?._pack
          ? { word: "PACK", kind: "cy", sm: true }
          : status === "homebrew" ? { word: "YOURS", kind: "ok", sm: true }
            : status === "hidden" ? { word: "HIDDEN", kind: "even", sm: true } : { word: "CHANGED", kind: "amber", sm: true },
        label: v?.label || builtIns[key]?.label || key,
        isHomebrew: status === "homebrew", isEdited: status === "edited", isHidden: status === "hidden", isBuiltIn: status === "builtin",
        family: humanize(archDefs[f.archetype]?.parent ?? ""),
        search: [v?.label || builtIns[key]?.label || key, f.identifiers, archDefs[f.archetype]?.label, archDefs[f.archetype]?.parent, f.description, ...(f.signature?.motifs ?? []), f.signature?.notes].filter(Boolean).join(" ").toLowerCase(),
        kind: status === "builtin" ? "builtin" : status === "homebrew" ? "yours" : v?._pack ? "pack" : status === "hidden" ? "hidden" : "changed",
        changed: status === "edited" && v ? Object.keys(v).filter((k) => !k.startsWith("_")).map((k) => FIELD_WORDS[k] ?? humanize(k)).join(", ") : null, // _src / _pack are bookkeeping
        archetype: status !== "hidden" ? (archDefs[live[key]?.archetype]?.label ?? null) : null,
        pack: v?._pack ? (getCustomContent()._packs?.[v._pack]?.name ?? v._pack) : null,
      };
    }).sort((a, b) => a.label.localeCompare(b.label));
    const editable = Object.entries(live)
      .filter(([k]) => builtIns[k] && !(k in custom))
      .map(([k, f]) => ({ key: k, label: f.label || k }))
      .sort((a, b) => a.label.localeCompare(b.label));
    return { rows, count: rows.length, changedCount: rows.filter((r) => !r.isBuiltIn).length, homebrewCount: rows.filter((r) => r.isHomebrew).length, reviewCount: rows.filter((r) => r.sigCheck).length, editable, q: this.fxQ ?? "", filter: this.fxFilter ?? "all", sort: this.fxSort ?? "name" };
  }

  /** Open the faction editor: a new homebrew faction (no key) or any live faction. */
  async _openFactionEditor(key = null) {
    const config = getEngineConfig();
    const live = config.factions?.FACTIONS ?? {};
    const archDefs = config.factions?.FACTION_ARCHETYPES ?? {};
    const builtIns = builtInMap("factions");
    const cur = key
      ? foundry.utils.deepClone(live[key])
      : { label: "", archetype: Object.keys(archDefs)[0], rivals: [], allies: [], disguiseDifficulty: 2, description: "" };
    if (!cur) return;

    const groups = new Map();
    for (const [k, a] of Object.entries(archDefs)) {
      const g = a.parent || "other";
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push({ key: k, label: a.label || humanize(k), selected: k === cur.archetype });
    }
    const relations = Object.entries(live)
      .filter(([k]) => k !== key)
      .map(([k, f]) => ({
        key: k, label: f.label || k, labelLower: (f.label || k).toLowerCase(), homebrew: !builtIns[k],
        rival: !!key && areRivals(live, key, k), ally: (cur.allies ?? []).includes(k),
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const ctx = {
      isBuiltIn: !!(key && builtIns[key]),
      label: cur.label ?? "", description: cur.description ?? "", disguiseDifficulty: cur.disguiseDifficulty ?? 2,
      identifiers: cur.identifiers ?? "",
      archetypeGroups: [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))
        .map(([g, options]) => ({ label: humanize(g), options: options.sort((x, y) => x.label.localeCompare(y.label)) })),
      relations,
      rivalCount: relations.filter((r) => r.rival).length,
      allyCount: relations.filter((r) => r.ally).length,
      styles: STYLE_KEYS.map((s) => ({ key: s, label: formatStyleName(s), value: cur.styleModifiers?.[s] ?? 0 })),
      palette: [0, 1, 2].map((i) => ({ on: !!cur.palette?.[i], value: cur.palette?.[i] ?? "#808080" })),
      chromeOptions: CHROME_OPTIONS.map(([k, label]) => ({ key: k, label, selected: (cur.chromeOverride ?? "") === k })),
      chromeWeightMod: cur.chromeWeightMod ?? 0,
      costFloor: cur.costOverride?.floor ?? "", costSweet: cur.costOverride?.sweet ?? "",
      armorMod: cur.armorMod ?? 0,
      sig: (() => {
        const s = cur.signature ?? {};
        const brandsAll = getEngineConfig().brands?.BRANDS ?? {};
        const pieces = [0, 1, 2, 3].map((i) => {
          const p = s.pieces?.[i] ?? {};
          return {
            note: p.note ?? "",
            garments: [{ key: "", label: "None", selected: !p.garment }, ...SC_SLOTS.map((g) => ({ key: g, label: humanize(g), selected: g === p.garment }))],
            styles: [{ key: "", label: "Any style", selected: !p.style }, ...STYLE_KEYS.map((k) => ({ key: k, label: formatStyleName(k), selected: k === p.style }))],
          };
        });
        return {
          open: !!(s.guessed?.length && !s.reviewed),
          summary: signatureSummary(cur, { labels: Object.fromEntries(Object.entries(brandsAll).map(([k, b]) => [k, b.label ?? k])) }),
          guessed: s.reviewed ? "" : (s.guessed ?? []).join(", "),
          motifs: (s.motifs ?? []).join(", "),
          pieces,
          brands: Object.entries(brandsAll).map(([k, b]) => ({ key: k, label: b.label ?? k, selected: (s.brands ?? []).includes(k) })).sort((a, b) => a.label.localeCompare(b.label)),
          chrome: SIGNATURE_CHROME.map((c) => ({ key: c, label: humanize(c), selected: (s.chrome ?? []).includes(c) })),
          uniforms: [{ key: "", label: "None", selected: !s.uniform }, ...getUniforms().map((u) => ({ key: u.id, label: u.name, selected: u.id === s.uniform }))],
          notes: s.notes ?? "",
          reviewed: !!s.reviewed,
        };
      })(),
    };
    const content = await renderTpl(FACTION_EDITOR, ctx);
    new Dialog({
      title: key ? `Edit faction: ${cur.label || key}` : "New faction",
      content,
      buttons: {
        save: { icon: '<i class="fas fa-floppy-disk"></i>', label: "Save", callback: (html) => this._saveFaction(key, cur, html) },
        cancel: { icon: '<i class="fas fa-xmark"></i>', label: "Cancel" },
      },
      default: "save",
      render: (html) => {
        html.find(".ncsoa-fx-search").on("input", (e) => {
          const q = e.currentTarget.value.trim().toLowerCase();
          html.find("[data-name]").each((_, el) => { el.style.display = !q || el.dataset.name.includes(q) ? "" : "none"; });
        });
        html.find("form.ncsoa-fx").on("submit", (e) => e.preventDefault());
      },
    }, { ...NCSOA_DIALOG, classes: [...NCSOA_DIALOG.classes, "ncsoa-fx-dialog"], width: 600, height: 720, resizable: true }).render(true);
  }

  /** Read the editor form and save: the faction itself plus every faction whose rivalry changed. */
  async _saveFaction(key, before, html) {
    const form = html[0]?.querySelector?.("form.ncsoa-fx") ?? html.find("form")[0];
    const fd = new FormData(form);
    const label = String(fd.get("label") ?? "").trim();
    if (!label) { ui.notifications?.warn("A faction needs a name."); return; }
    const live = foundry.utils.deepClone(this._factions());
    const finalKey = key ?? newKeyFor("factions", label, live);
    const num = (name, fallback) => {
      const raw = fd.get(name);
      if (raw === null || raw === "") return fallback;
      const n = Number(raw);
      return Number.isFinite(n) ? n : fallback;
    };
    const styleModifiers = {};
    for (const s of STYLE_KEYS) { const v = num(`style:${s}`, 0); if (v) styleModifiers[s] = v; }
    const floor = num("costFloor", null);
    const sweet = num("costSweet", null);
    const others = Object.keys(live).filter((k) => k !== finalKey);

    // Cleared optional fields are written as empty/null (not removed), so they also clear a built-in's value.
    live[finalKey] = {
      ...before,
      label,
      archetype: String(fd.get("archetype") ?? before.archetype),
      description: String(fd.get("description") ?? "").trim(),
      identifiers: String(fd.get("identifiers") ?? "").trim() || null,
      disguiseDifficulty: Math.max(1, Math.min(5, Math.round(num("disguiseDifficulty", 2)))),
      allies: others.filter((k) => fd.get(`ally:${k}`)),
      rivals: before.rivals ?? [],
      styleModifiers,
      palette: [0, 1, 2].filter((i) => fd.get(`paletteOn:${i}`)).map((i) => String(fd.get(`palette:${i}`))),
      chromeOverride: String(fd.get("chromeOverride") ?? "") || null,
      chromeWeightMod: num("chromeWeightMod", 0),
      costOverride: floor === null && sweet === null ? null : { ...(before.costOverride ?? {}), floor, sweet },
      armorMod: num("armorMod", 0),
      signature: (() => {
        const all = (name) => [...form.querySelectorAll(`[name='${name}'] option`)].filter((o) => o.selected).map((o) => o.value);
        const raw = {
          motifs: String(fd.get("sigMotifs") ?? ""),
          pieces: [0, 1, 2, 3].map((i) => ({ garment: String(fd.get(`sigPieceGarment:${i}`) ?? ""), style: String(fd.get(`sigPieceStyle:${i}`) ?? "") || null, note: String(fd.get(`sigPieceNote:${i}`) ?? "") })).filter((p) => p.garment),
          brands: all("sigBrands"), chrome: all("sigChrome"),
          uniform: String(fd.get("sigUniform") ?? "") || null,
          notes: String(fd.get("sigNotes") ?? ""),
          guessed: before.signature?.guessed ?? [],
          reviewed: !!fd.get("sigReviewed"),
        };
        return cleanSignature(raw, { garments: SC_SLOTS, styles: STYLE_KEYS, brands: Object.keys(getEngineConfig().brands?.BRANDS ?? {}), uniforms: getUniforms().map((u) => u.id) }).signature;
      })(),
    };

    // Rivalries stay symmetric (faction-matrix invariant): toggle each changed pair through setRivalry.
    let next = live;
    for (const k of others) {
      const want = !!fd.get(`rival:${k}`);
      if (want !== areRivals(next, finalKey, k)) next = setRivalry(next, finalKey, k, want);
    }
    const changed = { [finalKey]: next[finalKey] };
    for (const k of others) if (next[k] !== live[k]) changed[k] = next[k];
    await saveEntries("factions", changed);
    ui.notifications?.info(`Saved faction: ${label}.`);
    this.render(false);
  }

  /** Revert an edited built-in, unhide a hidden one, or delete a homebrew faction. */
  async _revertFaction(key) {
    const custom = getCustomContent().factions ?? {};
    if (!(key in custom)) return;
    const builtIn = builtInMap("factions")[key];
    const label = custom[key]?.label || builtIn?.label || key;
    const what = !builtIn ? "Delete this homebrew faction"
      : custom[key] === null ? "Bring this faction back" : "Undo your changes to this faction";
    const ok = await Dialog.confirm({
      options: NCSOA_DIALOG,
      title: `${what}?`,
      content: `<p>${what}: <strong>${esc(label)}</strong>?${!builtIn ? " Other factions' rivalries with it will stop matching." : ""}</p>`,
    });
    if (!ok) return;
    await revertEntry("factions", key);
    this.render(false);
  }

  /** Hide a built-in faction from this world (reversible from the list). */
  async _hideFaction(key) {
    const f = this._factions()[key];
    if (!f || !builtInMap("factions")[key]) return;
    const ok = await Dialog.confirm({
      options: NCSOA_DIALOG,
      title: "Hide this faction?",
      content: `<p>Hide <strong>${esc(f.label || key)}</strong> in this world? It stops being read and drops out of lists. You can bring it back from <em>Your factions</em>.</p>`,
    });
    if (!ok) return;
    await saveEntries("factions", { [key]: null });
    this.render(false);
  }

  // ── The editable lists (2026-11-13: Clothing, Places, Types, Uniforms, tone tables) ────────────────────────

  /** One list's context for templates/partials/library.hbs. */
  _libraryContext(id) {
    const kind = LIBRARY[id];
    const ui = LIB_UI[id] ?? {};
    const st = (this.libState[id] ??= { q: "", filter: "all", sort: kind.sorts?.[0]?.[0] ?? "name", sel: {}, picked: [] });
    const attr = (v) => esc(v ?? "");
    const rows = kind.rows().map((r) => ({
      ...r,
      dataAttrs: Object.entries(r.data ?? {}).map(([k, v]) => `data-x-${k.replace(/[^\w-]/g, "").toLowerCase()}="${attr(v)}"`).join(" "),
    }));
    const shownCount = rows.length;
    return {
      id, title: ui.title ?? id, intro: ui.intro ?? "", empty: ui.empty ?? "Nothing here.",
      meta: `${shownCount} in all`,
      csv: !!kind.csv, bulk: !!kind.bulk,
      actions: ui.newLabel ? [{ action: "lib-new", label: ui.newLabel, icon: "fa-plus", primary: true }] : [],
      q: st.q,
      filters: (kind.filters ?? []).map(([value, label]) => ({ value, label, on: st.filter === value })),
      sorts: (kind.sorts ?? []).map(([value, label]) => ({ value, label, selected: st.sort === value })),
      selects: (kind.selects ?? []).map((s) => ({ name: s.name, label: s.label, options: s.options().map(([value, label]) => ({ value, label, selected: st.sel[s.name] === value })) })),
      rows,
    };
  }

  /** Filter, sort and count a list in place (keeps focus in the search box). */
  _libraryApply(html, id) {
    const sec = html.find(`.soa-lib[data-lib="${id}"]`)[0];
    if (!sec) return;
    const kind = LIBRARY[id];
    const st = this.libState[id];
    const list = sec.querySelector(".soa-lib-list");
    if (!list) return;
    const rows = [...list.querySelectorAll("[data-lib-key]")];
    const q = String(st.q ?? "").trim().toLowerCase();
    const f = st.filter ?? "all";
    const fAttr = kind.rowFilter?.[f];
    let shown = 0;
    for (const el of rows) {
      let ok = !q || el.dataset.libSearch.includes(q);
      if (ok && f !== "all") ok = fAttr ? el.getAttribute(`data-x-${fAttr.toLowerCase()}`) === "1" : el.dataset.libKind === f;
      for (const [name, v] of Object.entries(st.sel ?? {})) if (ok && v) ok = el.getAttribute(`data-x-${name}`) === v;
      el.hidden = !ok;
      if (ok) shown++;
    }
    const by = st.sort ?? "name";
    const keyOf = (el) => `${by === "kind" ? el.dataset.libKind : el.getAttribute(`data-x-${by}`) ?? ""}|${el.getAttribute("data-x-name") ?? ""}`;
    rows.sort((a, b) => keyOf(a).localeCompare(keyOf(b))).forEach((el) => list.appendChild(el));
    sec.querySelector("[data-lib-count]").textContent = `${shown} of ${rows.length}`;
    sec.querySelectorAll("[data-lib-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.libFilter === f)));
    const picked = (st.picked ?? []).length;
    const bar = sec.querySelector("[data-lib-bulkbar]");
    if (bar) { bar.hidden = !picked; bar.querySelector("[data-lib-picked]").textContent = `${picked} picked`; }
  }

  /** Open the editor for one entry (key null = a new one). */
  async _libraryEdit(id, key = null) {
    const kind = LIBRARY[id];
    const value = key ? await (kind.getAsync ?? kind.get).call(kind, key) : kind.blank?.();
    if (key && !value) { ui.notifications?.warn("That entry is gone."); return; }
    const item = id === "items" && key ? await fromUuid(key) : null;
    await openRecordEditor({
      title: kind.editTitle ? kind.editTitle(value, key, item) : (key ? "Edit" : "New"),
      fields: fieldsOf(kind, key),
      value: value ?? {},
      other: kind.other !== false && id !== "items",
      onSave: async (next) => { const ok = await kind.save(key, next); if (ok !== false) this.render(false); return ok; },
    });
  }

  async _libraryBulk(id) {
    const kind = LIBRARY[id];
    const keys = this.libState[id]?.picked ?? [];
    if (!keys.length) return;
    await openRecordEditor({
      title: `Edit ${keys.length} pieces`, fields: fieldsOf(kind, null), value: {}, bulk: true,
      intro: "Only what you change is applied; everything left as is stays as each piece has it.",
      onSave: async (next, edits) => {
        if (!Object.keys(edits).length) return true;
        await kind.saveMany(keys, edits);
        this.libState[id].picked = [];
        this.render(false);
        return true;
      },
    });
  }

  async _libraryConfirm(id, key, action) {
    const kind = LIBRARY[id];
    const row = kind.rows().find((r) => r.key === key);
    const name = esc(row?.title ?? key);
    const WORDS = {
      "lib-hide": ["Hide it in this world?", `<p>Hide <b>${name}</b>? It stops being used and drops out of lists. You can bring it back here.</p>`],
      "lib-revert": row?.kind === "hidden" ? ["Bring it back?", `<p><b>${name}</b> is used again in this world.</p>`]
        : row?.kind === "yours" || (row?.kind === "pack" && !row?.builtin) ? ["Remove it?", `<p>Remove <b>${name}</b> from this world? ${row?.kind === "pack" ? "Importing its pack again brings it back." : "This can't be undone."}</p>`]
        : ["Back to the built-in?", `<p><b>${name}</b> goes back to how the module ships it; your changes (or the pack's) are dropped.</p>`],
      "lib-delete": ["Delete it?", `<p>Delete <b>${name}</b>? This can't be undone.</p>`],
    };
    const [title, content] = WORDS[action];
    const ok = await Dialog.confirm({ options: NCSOA_DIALOG, title, content });
    if (!ok) return;
    if (action === "lib-hide") await kind.hide(key);
    else if (action === "lib-delete") await kind.remove(key);
    else await kind.revert(key);
    this.render(false);
  }

  /** Stock a Cyberpunk RED shop (a container set to Shop) from a shop recipe: a new shop or one the world has. */
  async _shopStock(key) {
    const shop = getShops().find((s) => s.id === key);
    if (!shop) return;
    const existing = cprShops().sort((a, b) => a.name.localeCompare(b.name));
    const opts = [`<option value="">A new shop: ${esc(shop.name)}</option>`, ...existing.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`)].join("");
    const content = `<form class="ncsoa-form">
      <p>Copies of the items that match <b>${esc(shop.name)}</b> go on the shelves at its prices. Players buy and sell there
      by Cyberpunk RED's own shop rules.</p>
      <div class="form-group"><label>Into</label><select name="target">${opts}</select></div>
      <div class="form-group"><label>How many</label><input type="number" name="count" min="1" value="${shop.stock?.count ?? ""}" placeholder="all that match"></div>
    </form>`;
    const picked = await Dialog.prompt({
      title: "Stock a Cyberpunk RED shop", content, label: "Stock it", rejectClose: false, options: NCSOA_DIALOG,
      callback: (html) => {
        const f = (html[0] ?? html).querySelector("form");
        return { target: f.target.value || null, count: f.count.value ? Number(f.count.value) : null };
      },
    });
    if (!picked) return;
    const target = picked.target ? game.actors.get(picked.target) : null;
    const { actor, added, matched } = await stockCprShop(shop, { target, count: picked.count, trends: getTrends() });
    if (!added) { ui.notifications?.warn(`Nothing matches ${shop.name}. Check where its items come from and its filters.`); return; }
    ui.notifications?.info(`${actor.name}: ${added} item${added === 1 ? "" : "s"} on the shelves${added < matched ? ` (of ${matched} that match)` : ""}.`);
    actor.sheet?.render(true);
  }

  /** A world roll table from a shop recipe, each result pointing at the real item. */
  async _shopTable(key) {
    const shop = getShops().find((s) => s.id === key);
    if (!shop) return;
    const { table, count } = await shopRollTable(shop, { trends: getTrends() });
    if (!table) { ui.notifications?.warn(`Nothing matches ${shop.name}. Check where its items come from and its filters.`); return; }
    ui.notifications?.info(`Roll table "${table.name}": ${count} result${count === 1 ? "" : "s"}.`);
    table.sheet?.render(true);
  }

  /** Any settings blob as JSON: see it, change it, save it back (Config Data). */
  async _jsonEdit(key) {
    let data;
    try { data = DataStore.get(key); } catch { data = null; }
    const entry = CONFIGS.find((c) => c.key === key);
    const content = `<form class="ncsoa ncsoa-rec"><p class="rec-intro">Changes are saved as soon as you press Save. Download a copy first if you might want this back.</p><textarea name="json" class="rec-json" rows="24">${esc(JSON.stringify(data ?? entry?.seed ?? {}, null, 2))}</textarea></form>`;
    new Dialog({
      title: `Edit: ${entry?.journal?.replace(/^Style Checker - /, "") ?? key}`,
      content,
      buttons: {
        save: { icon: '<i class="fas fa-floppy-disk"></i>', label: "Save", callback: async (html) => {
          const raw = html.find("textarea[name=json]").val();
          let parsed;
          try { parsed = JSON.parse(raw); } catch (e) { ui.notifications?.error(`Not valid JSON (${e.message}). Nothing was saved.`); return; }
          await DataStore.set(key, parsed);
          ui.notifications?.info("Saved.");
          this.render(false);
        } },
        cancel: { icon: '<i class="fas fa-xmark"></i>', label: "Cancel" },
      },
      default: "save",
    }, { ...NCSOA_DIALOG, classes: [...NCSOA_DIALOG.classes, "ncsoa-rec-dialog"], width: 640, height: 720, resizable: true }).render(true);
  }

  /** The tone tables (tunables.tone) as one JSON file, and back. */
  _toneExport() {
    saveFile(JSON.stringify({ format: "ncsoa-tone", tone: getTunables().tone ?? {}, typeTelling: getTunables().types?.telling ?? {} }, null, 2), "application/json", "ncsoa-tone-tables.json");
  }
  async _toneImport(file) {
    if (!file) return;
    let data;
    try { data = JSON.parse(await file.text()); } catch (e) { ui.notifications?.error(`Can't read that file: ${e.message}`); return; }
    if (data?.format !== "ncsoa-tone" || typeof data.tone !== "object") { ui.notifications?.error("That isn't a tone tables file from this module."); return; }
    const ok = await Dialog.confirm({ options: NCSOA_DIALOG, title: "Load these tone tables?", content: `<p>Every tone guess, district kind, type register and telling garment is replaced by the ones in <b>${esc(file.name)}</b>.</p>` });
    if (!ok) return;
    const overlay = foundry.utils.deepClone(this._overlay());
    overlay.tone = data.tone;
    overlay.types = { ...(overlay.types ?? {}), telling: data.typeTelling ?? {} };
    await DataStore.set(SETTINGS.TUNABLES, overlay);
    ui.notifications?.info("Tone tables loaded.");
    this.render(false);
  }

  // Migration (M5) left the window on 2026-11-13 (GM): api.migration.migrateScItems(items, { dryRun }) still runs it.

  _overlay() {
    try { return DataStore.get(SETTINGS.TUNABLES) || {}; } catch { return {}; }
  }
  _schemaOf(key) {
    try { return DataStore.getEnvelope(key)?.schema ?? 1; } catch { return 1; }
  }
  _countLeaves(obj) {
    let n = 0;
    for (const v of Object.values(obj)) n += v && typeof v === "object" && !Array.isArray(v) ? this._countLeaves(v) : 1;
    return n;
  }

  /** Required by FormApplication; our Save flow is manual (see activateListeners). */
  async _updateObject() {}

  async _saveTuning(html) {
    // MERGE the rendered knobs into the existing overlay — never rebuild from
    // the view. The Common view renders a curated handful; a preset writes a
    // wide overlay; rebuilding would silently wipe every unrendered override.
    const edits = [];
    html.find("[data-knob]").each((_, el) => {
      const raw = el.value;
      if (raw === "" || raw == null) return;
      const num = Number(raw);
      if (!Number.isNaN(num)) edits.push({ path: el.dataset.knob, value: num });
    });
    const overlay = mergeKnobEdits(this._overlay(), edits, TUNABLES_DEFAULTS);
    await DataStore.set(SETTINGS.TUNABLES, overlay);
    ui.notifications?.info(`Tuning saved — ${countLeaves(overlay)} override(s) active.`);
    this.render(false);
  }

  /** The words the cards use (2026-11-12): price bands and style-mix words, as they stand now. */
  _wordsContext() {
    const T = getTunables();
    const bands = (T.ratings?.dripTiers ?? []).map((b, i) => ({ i, minCost: b.minCost, rating: b.rating, grade: b.grade, changed: JSON.stringify(b) !== JSON.stringify(TUNABLES_DEFAULTS.ratings.dripTiers[i] ?? null) }));
    const words = T.ratings?.cohesionWords ?? {};
    const LABEL = { SIGNATURE: "Sticks to one style", COORDINATED: "Mostly one style", MIXED: "A mix", CHAOTIC: "No through-line", "NO OUTFIT": "Wearing nothing" };
    return {
      bands,
      cohesion: Object.keys(TUNABLES_DEFAULTS.ratings.cohesionWords).map((k) => ({ key: k, label: LABEL[k] ?? k, word: words[k] ?? "", def: TUNABLES_DEFAULTS.ratings.cohesionWords[k] })),
    };
  }

  async _saveWords(html) {
    const bands = [];
    html.find("[data-band]").each((_, row) => {
      const i = Number(row.dataset.band);
      const base = TUNABLES_DEFAULTS.ratings.dripTiers[i] ?? { tier: i + 1, grade: "" };
      const minCost = Math.max(0, Number(row.querySelector("[data-band-min]")?.value) || 0);
      const rating = String(row.querySelector("[data-band-name]")?.value ?? "").trim() || base.rating;
      bands.push({ ...base, minCost, rating });
    });
    bands.sort((a, b) => b.minCost - a.minCost);
    if (bands.length) bands[bands.length - 1].minCost = 0; // the cheapest band catches everything
    const cohesionWords = {};
    html.find("[data-coh]").each((_, el) => { const v = String(el.value ?? "").trim(); if (v) cohesionWords[el.dataset.coh] = v; });
    const overlay = foundry.utils.deepClone(this._overlay());
    overlay.ratings = { ...(overlay.ratings ?? {}) };
    if (JSON.stringify(bands) === JSON.stringify(TUNABLES_DEFAULTS.ratings.dripTiers)) delete overlay.ratings.dripTiers; else overlay.ratings.dripTiers = bands;
    const cw = Object.fromEntries(Object.entries(cohesionWords).filter(([k, v]) => v !== TUNABLES_DEFAULTS.ratings.cohesionWords[k]));
    if (Object.keys(cw).length) overlay.ratings.cohesionWords = cw; else delete overlay.ratings.cohesionWords;
    if (!Object.keys(overlay.ratings).length) delete overlay.ratings;
    await DataStore.set(SETTINGS.TUNABLES, overlay);
    ui.notifications?.info("Card words saved.");
    this.render(false);
  }

  async _resetWords() {
    const overlay = foundry.utils.deepClone(this._overlay());
    if (overlay.ratings) { delete overlay.ratings.dripTiers; delete overlay.ratings.cohesionWords; if (!Object.keys(overlay.ratings).length) delete overlay.ratings; }
    await DataStore.set(SETTINGS.TUNABLES, overlay);
    ui.notifications?.info("Card words back to the defaults.");
    this.render(false);
  }

  /** Clothing whose saved garment differs from the one its name gives (only where the name clearly says one). */
  _garmentMismatches() {
    const all = [...(game.items ?? [])].map((i) => [i, null]);
    for (const a of game.actors ?? []) for (const i of a.items ?? []) all.push([i, a]);
    const rows = [];
    for (const [item, actor] of all) {
      if (item.type !== "clothing") continue;
      const saved = dualReadStyleData(item).styleData?.scSlot;
      const said = nameSlot(item.name);
      if (!saved || !said || saved === said) continue;
      // Close enough to leave alone: a bandanna worn as a scarf, a jacket saved as a coat, a choker as a necklace.
      const SAME = [["scarf", "hat"], ["jacket", "coat"], ["cloak", "cape"], ["necklace", "choker"], ["necklace", "chain"], ["shirt", "undershirt"], ["shirt", "overshirt"], ["shoes", "boots"], ["pants", "leggings"]];
      if (SAME.some(([a, b]) => (saved === a && said === b) || (saved === b && said === a))) continue;
      rows.push({ uuid: item.uuid, name: item.name, owner: actor?.name ?? "World item", from: humanize(saved), to: said, toLabel: humanize(said) });
    }
    return rows.sort((a, b) => a.name.localeCompare(b.name));
  }

  async _resetTuning() {
    // Design pass 2: this used to reset on one click.
    const ok = await Dialog.confirm({
      options: NCSOA_DIALOG,
      title: "Reset all tuning?",
      content: "<p>Every dial goes back to the module's default, and any preset you picked is cleared. This can't be undone; download your settings from Config Data first if you might want them back.</p>",
    });
    if (!ok) return;
    await DataStore.set(SETTINGS.TUNABLES, {});
    ui.notifications?.info("Tuning reset to defaults.");
    this.render(false);
  }

  // ── Content packs (R4) ──────────────────────────────────────────────────────

  async _importPackFile(file) {
    if (!file) return;
    let pack;
    try { pack = JSON.parse(await file.text()); } catch { ui.notifications?.error("That file isn't valid JSON."); return; }
    const check = validatePack(pack, { factions: getEngineConfig().factions?.FACTIONS ?? {} });
    if (!check.ok) { ui.notifications?.error(`Can't import: ${check.errors.join(" ")}`); return; }
    const pc = packCounts(pack);
    // "1 brand", not "1 brands" (2026-12-13).
    const counts = Object.entries(pc).filter(([, n]) => n).map(([k, n]) => `<li>${n} ${n === 1 ? k.replace(/s$/, "") : k}</li>`).join("");
    const again = importedPacks().some((p) => p.id === pack.id);
    const keepMine = this.packKeepMine !== false;
    const ok = await Dialog.confirm({
      options: NCSOA_DIALOG,
      title: `${again ? "Update" : "Import"} ${esc(pack.name ?? pack.id)}?`,
      content: `<p>${esc(pack.note ?? "")}</p><ul>${counts}</ul>
        <p>${keepMine ? "Anything you made or changed yourself is kept; the pack skips those." : "The pack overwrites matching entries, including your own changes."}
        ${again ? " This replaces what the earlier version of this pack brought." : ""}${pc.items ? " Clothing goes into a world Item folder named after the pack." : ""}</p>
        ${check.warnings.length ? `<details><summary>${check.warnings.length} warning(s)</summary><ul>${check.warnings.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></details>` : ""}`,
    });
    if (!ok) return;
    const r = await importPack(pack, { keepMine });
    ui.notifications?.info(`Imported ${pack.name ?? pack.id}: ${r.added} added, ${r.updated} updated${r.skipped.length ? `, ${r.skipped.length} kept as yours` : ""}${pc.items ? `; items ${r.items.created} new, ${r.items.updated} updated` : ""}.`);
    this.render(false);
  }

  async _removePack(id) {
    const p = importedPacks().find((x) => x.id === id);
    if (!p) return;
    const ok = await Dialog.confirm({
      options: NCSOA_DIALOG,
      title: `Remove ${esc(p.name)}?`,
      content: "<p>Takes out every faction, district, venue, brand, shop, trend and uniform this pack brought. Your own work stays. Its clothing items stay in their folder; delete the folder yourself if you want them gone.</p>",
    });
    if (!ok) return;
    await removePack(id);
    ui.notifications?.info(`Removed ${p.name}.`);
    this.render(false);
  }

  // ── Spreadsheets (2026-11-12) ─────────────────────────────────────────────────

  _exportCsv() {
    const set = this.csvSet ?? "gates";
    saveFile(exportCsv(set), "text/csv", `ncsoa-${CSV_SETS[set].label.toLowerCase()}.csv`);
  }

  async _importCsvFile(file) {
    if (!file) return;
    const set = this.csvSet ?? "gates";
    const label = CSV_SETS[set].label;
    let plan;
    try { plan = planCsv(set, await file.text()); } catch (e) { ui.notifications?.error(`Can't read that CSV: ${e.message}`); return; }
    const added = Object.keys(plan.added); const changed = Object.keys(plan.changed);
    const nameOf = (k) => esc(plan.added[k]?.name ?? plan.added[k]?.label ?? plan.changed[k]?.name ?? plan.changed[k]?.label ?? k);
    const list = (keys) => keys.slice(0, 12).map((k) => `<li>${nameOf(k)}</li>`).join("") + (keys.length > 12 ? `<li>and ${keys.length - 12} more</li>` : "");
    if (!added.length && !changed.length) {
      ui.notifications?.info(`Nothing to change in ${label}: ${plan.same.length} row(s) match${plan.errors.length ? `, ${plan.errors.length} row(s) couldn't be read` : ""}.`);
      return;
    }
    const ok = await Dialog.confirm({
      options: NCSOA_DIALOG,
      title: `Import ${esc(file.name)} into ${label}?`,
      content: `${added.length ? `<p><b>${added.length} new</b></p><ul>${list(added)}</ul>` : ""}
        ${changed.length ? `<p><b>${changed.length} changed</b> (saved as your own version; a pack won't overwrite them)</p><ul>${list(changed)}</ul>` : ""}
        <p>${plan.same.length} row(s) unchanged are left alone.</p>
        ${plan.errors.length ? `<details open><summary>${plan.errors.length} row(s) skipped</summary><ul>${plan.errors.slice(0, 10).map((e) => `<li>${esc(e)}</li>`).join("")}</ul></details>` : ""}`,
    });
    if (!ok) return;
    const n = await applyCsv(set, plan);
    ui.notifications?.info(`${label}: ${n} row(s) saved from ${file.name}.`);
    this.render(false);
  }

  _exportHomebrew() {
    const pack = exportHomebrew();
    saveFile(JSON.stringify(pack, null, 2), "application/json", `${pack.id}.json`);
  }

  async _resetConfig(key) {
    const entry = CONFIGS.find((c) => c.key === key);
    if (!entry) return;
    const confirmed = await Dialog.confirm({
      options: NCSOA_DIALOG,
      title: "Reset config to seed?",
      content: `<p>Reset <strong>${entry.journal}</strong> to the bundled default? Any GM edits to it are lost.</p>`,
    });
    if (!confirmed) return;
    await DataStore.set(key, foundry.utils.deepClone(entry.seed), entry.schema);
    ui.notifications?.info(`${entry.journal} reset to seed.`);
    this.render(false);
  }

  _exportConfig(key) {
    const entry = CONFIGS.find((c) => c.key === key);
    const data = DataStore.getEnvelope(key);
    if (!entry || !data) return;
    saveFile(JSON.stringify(data, null, 2), "application/json", `ncsoa-${key}.json`);
  }

  activateListeners(html) {
    super.activateListeners(html);
    html.find("[data-tab]").on("click", (e) => { this.currentTab = e.currentTarget.dataset.tab; this.render(false); });
    html.find("[data-action='save-tuning']").on("click", () => this._saveTuning(html));
    html.find("[data-action='save-words']").on("click", () => this._saveWords(html));
    // Garment icons on the items themselves (2026-11-12).
    html.find("[data-badge]").on("click", async (e) => {
      let on = {}; try { on = { ...(game.settings.get(MODULE_ID, SETTINGS.GARMENT_BADGES) ?? {}) }; } catch { on = {}; }
      const k = e.currentTarget.dataset.badge;
      on[k] = on[k] === false;
      await game.settings.set(MODULE_ID, SETTINGS.GARMENT_BADGES, on);
      this.iconCheck = "Badges changed. Put icons on every clothing item to update the items' own images.";
      this.render(false);
    });
    // Garment check (2026-11-12): pieces whose saved garment the name disagrees with ("Preview Dress" saved as a shirt).
    html.find("[data-action='garment-check']").on("click", () => { this.garmentCheck = this._garmentMismatches(); this.render(false); });
    html.find("[data-action='garment-fix']").on("click", async (e) => {
      const rows = this._garmentMismatches();
      const only = e.currentTarget.dataset.uuid;
      let n = 0;
      for (const r of rows) {
        if (only && r.uuid !== only) continue;
        const item = await fromUuid(r.uuid);
        if (!item) continue;
        const def = (getTunables().slots?.slotDefaults ?? {})[r.to] ?? {};
        await patchStyleData(item, { scSlot: r.to, regions: def.regions ?? [], layer: def.layer ?? 1, coverage: def.coverage ?? "major" });
        n++;
      }
      this.garmentCheck = this._garmentMismatches();
      ui.notifications?.info(`${n} piece(s) now use the garment their name says.`);
      this.render(false);
    });
    html.find("[data-action='icons-check']").on("click", async () => {
      const t = await bakeAll({ dryRun: true });
      this.iconCheck = `${t.baked} clothing item(s) would get their icon; ${t.same} already have it; ${t.skipped} keep their own art.`;
      this.render(false);
    });
    html.find("[data-action='icons-bake']").on("click", async () => {
      ui.notifications?.info("Putting the garment icons on every clothing item…");
      const t = await bakeAll();
      this.iconCheck = `Done: ${t.baked} item(s) got their icon; ${t.same} already had it; ${t.skipped} keep their own art.`;
      this.render(false);
    });
    html.find("[data-action='icons-unbake']").on("click", async () => {
      const ok = await Dialog.confirm({ options: NCSOA_DIALOG, title: "Put the original icons back?", content: "<p>Every clothing item the module gave an icon goes back to the icon it had before. The saved icon files stay in ncsoa-icons.</p>" });
      if (!ok) return;
      const n = await unbakeAll();
      this.iconCheck = `${n} item(s) back to their original icon.`;
      this.render(false);
    });
    html.find("[data-action='reset-words']").on("click", () => this._resetWords());
    html.find("[data-action='reset-tuning']").on("click", () => this._resetTuning());

    // M9.4a — preset bar + the Common/Full view switch + the full-view filter.
    html.find("[data-control='preset-pick']").on("change", (e) => {
      this.presetPick = e.currentTarget.value;
      this.render(false);
    });
    html.find("[data-action='apply-preset']").on("click", (e) => this._applyPreset(e.currentTarget.dataset.preset));
    html.find("[data-action='tuning-view']").on("click", (e) => {
      this.tuningView = e.currentTarget.dataset.view;
      this.render(false);
    });
    const applyKnobSearch = (term) => {
      this.tuningSearch = term;
      const q = term.trim().toLowerCase();
      html.find("[data-knob-path]").each((_, el) => {
        el.style.display = !q || el.dataset.knobPath.includes(q) ? "" : "none";
      });
      // hide groups left with no visible knobs
      html.find("[data-knob-group]").each((_, el) => {
        const any = Array.from(el.querySelectorAll("[data-knob-path]")).some((k) => k.style.display !== "none");
        el.style.display = any ? "" : "none";
      });
    };
    html.find("[data-control='knob-search']").on("input", (e) => applyKnobSearch(e.currentTarget.value));
    if (this.tuningView === "full" && this.tuningSearch) applyKnobSearch(this.tuningSearch);
    html.find("[data-action='reset-config']").on("click", (e) => this._resetConfig(e.currentTarget.dataset.key));
    enhancePickers(html); // design pass 2: searchable faction lists
    // R4: content packs.
    html.find("[data-action='pack-import']").on("click", () => html.find("[data-control='pack-file']").trigger("click"));
    html.find("[data-control='pack-file']").on("change", (e) => this._importPackFile(e.currentTarget.files?.[0]));
    html.find("[data-control='pack-keep']").on("change", (e) => { this.packKeepMine = e.currentTarget.checked; });
    html.find("[data-action='pack-remove']").on("click", (e) => this._removePack(e.currentTarget.dataset.pack));
    html.find("[data-action='pack-bundled']").on("click", async (e) => {
      const b = packsOnOffer().find((x) => x.id === e.currentTarget.dataset.pack);
      if (!b) return;
      try {
        const res = await fetch(b.path);
        if (!res.ok) throw new Error(`${res.status}`);
        await this._importPackFile(new File([await res.text()], b.file.split("/").pop(), { type: "application/json" }));
      } catch (err) { ui.notifications?.error(`Couldn't load ${b.name}: ${err.message}`); }
    });
    html.find("[data-action='pack-export']").on("click", () => this._exportHomebrew());
    html.find("[data-control='csv-set']").on("change", (e) => { this.csvSet = e.currentTarget.value; });
    html.find("[data-action='csv-export']").on("click", () => this._exportCsv());
    html.find("[data-action='csv-import']").on("click", () => html.find("[data-control='csv-file']").trigger("click"));
    html.find("[data-control='csv-file']").on("change", (e) => { this._importCsvFile(e.currentTarget.files?.[0]); e.currentTarget.value = ""; });
    html.find("[data-action='export-config']").on("click", (e) => this._exportConfig(e.currentTarget.dataset.key));
    // The editable lists (2026-11-13).
    html.find("[data-sub]").on("click", (e) => { this.sub[this.currentTab] = e.currentTarget.dataset.sub; this.render(false); });
    html.find(".soa-lib").each((_, sec) => {
      const id = sec.dataset.lib;
      const st = this.libState[id];
      if (!st) return;
      const $s = $(sec);
      $s.find("[data-lib-q]").on("input", (e) => { st.q = e.currentTarget.value; this._libraryApply(html, id); });
      $s.find("[data-lib-filter]").on("click", (e) => { st.filter = e.currentTarget.dataset.libFilter; this._libraryApply(html, id); });
      $s.find("[data-lib-sort]").on("change", (e) => { st.sort = e.currentTarget.value; this._libraryApply(html, id); });
      $s.find("[data-lib-select]").on("change", (e) => { st.sel[e.currentTarget.dataset.libSelect] = e.currentTarget.value; this._libraryApply(html, id); });
      $s.find("[data-lib-pick]").each((_, cb) => { cb.checked = (st.picked ?? []).includes(cb.value); });
      $s.find("[data-lib-pick]").on("change", (e) => {
        const set = new Set(st.picked ?? []);
        if (e.currentTarget.checked) set.add(e.currentTarget.value); else set.delete(e.currentTarget.value);
        st.picked = [...set];
        this._libraryApply(html, id);
      });
      this._libraryApply(html, id);
    });
    html.find("[data-action='lib-new']").on("click", (e) => this._libraryEdit(e.currentTarget.dataset.lib, null));
    html.find("[data-action='lib-edit']").on("click", (e) => this._libraryEdit(e.currentTarget.dataset.lib, e.currentTarget.dataset.key));
    html.find("[data-action='lib-hide'], [data-action='lib-revert'], [data-action='lib-delete']").on("click", (e) => this._libraryConfirm(e.currentTarget.dataset.lib, e.currentTarget.dataset.key, e.currentTarget.dataset.action));
    html.find("[data-action='lib-sheet']").on("click", async (e) => { const it = await fromUuid(e.currentTarget.dataset.key); it?.sheet?.render(true); });
    html.find("[data-action='lib-stock']").on("click", (e) => this._shopStock(e.currentTarget.dataset.key));
    html.find("[data-action='lib-table']").on("click", (e) => this._shopTable(e.currentTarget.dataset.key));
    html.find("[data-action='lib-bulk']").on("click", (e) => this._libraryBulk(e.currentTarget.dataset.lib));
    html.find("[data-action='lib-pick-shown']").on("click", (e) => {
      const id = e.currentTarget.dataset.lib;
      const sec = html.find(`.soa-lib[data-lib="${id}"]`)[0];
      this.libState[id].picked = [...sec.querySelectorAll("[data-lib-key]")].filter((el) => !el.hidden).map((el) => el.dataset.libKey);
      sec.querySelectorAll("[data-lib-pick]").forEach((cb) => { cb.checked = this.libState[id].picked.includes(cb.value); });
      this._libraryApply(html, id);
    });
    html.find("[data-action='lib-pick-none']").on("click", (e) => {
      const id = e.currentTarget.dataset.lib;
      this.libState[id].picked = [];
      html.find(`.soa-lib[data-lib="${id}"] [data-lib-pick]`).prop("checked", false);
      this._libraryApply(html, id);
    });
    html.find("[data-action='lib-csv-export']").on("click", (e) => { this.csvSet = LIBRARY[e.currentTarget.dataset.lib].csv; this._exportCsv(); });
    html.find("[data-action='lib-csv-import']").on("click", (e) => {
      this.csvSet = LIBRARY[e.currentTarget.dataset.lib].csv;
      const input = document.createElement("input");
      input.type = "file"; input.accept = ".csv,text/csv";
      input.addEventListener("change", () => this._importCsvFile(input.files?.[0]));
      input.click();
    });
    html.find("[data-action='json-edit']").on("click", (e) => this._jsonEdit(e.currentTarget.dataset.key));
    html.find("[data-action='tone-export']").on("click", () => this._toneExport());
    html.find("[data-action='tone-import']").on("click", () => html.find("[data-control='tone-file']").trigger("click"));
    html.find("[data-control='tone-file']").on("change", (e) => { this._toneImport(e.currentTarget.files?.[0]); e.currentTarget.value = ""; });

    // §14.7 faction matrix.
    html.find("[data-control='matrix-faction']").on("change", (e) => {
      this.matrixFaction = e.currentTarget.value;
      this.render(false);
    });
    html.find("[data-rival]").on("change", (e) => {
      this._toggleRivalry(e.currentTarget.dataset.faction, e.currentTarget.dataset.rival, e.currentTarget.checked);
    });
    html.find("[data-action='unpair']").on("click", (e) => {
      this._toggleRivalry(e.currentTarget.dataset.a, e.currentTarget.dataset.b, false);
    });
    // Your factions (schema 3 custom content).
    html.find("[data-action='faction-new']").on("click", () => this._openFactionEditor(null));
    // Factions: search, filter and sort in place (2026-11-12); the choices survive re-renders.
    const fxApply = () => {
      const list = html.find(".soa-fx-list")[0];
      if (!list) return;
      const q = String(this.fxQ ?? "").trim().toLowerCase();
      const f = this.fxFilter ?? "all";
      const rows = [...list.querySelectorAll("[data-fx-key]")];
      let shown = 0;
      for (const el of rows) {
        const d = el.dataset;
        const ok = (!q || d.fxSearch.includes(q)) && (f === "all" || (f === "review" ? d.fxReview === "1" : d.fxKind === f));
        el.hidden = !ok;
        if (ok) shown++;
      }
      const by = this.fxSort ?? "name";
      const key = (el) => by === "type" ? `${el.dataset.fxArch}|${el.dataset.fxName}` : by === "family" ? `${el.dataset.fxFamily}|${el.dataset.fxName}`
        : by === "review" ? `${el.dataset.fxReview === "1" ? 0 : 1}|${el.dataset.fxName}` : by === "kind" ? `${el.dataset.fxKind}|${el.dataset.fxName}` : el.dataset.fxName;
      rows.sort((a, b) => key(a).localeCompare(key(b))).forEach((el) => list.appendChild(el));
      html.find("[data-fx-count]").text(`${shown} of ${rows.length}`);
      html.find("[data-fx-filter]").each((_, b) => b.setAttribute("aria-pressed", String(b.dataset.fxFilter === f)));
    };
    html.find("[data-control='fx-q']").on("input", (e) => { this.fxQ = e.currentTarget.value; fxApply(); });
    html.find("[data-fx-filter]").on("click", (e) => { this.fxFilter = e.currentTarget.dataset.fxFilter; fxApply(); });
    html.find("[data-control='fx-sort']").on("change", (e) => { this.fxSort = e.currentTarget.value; fxApply(); });
    fxApply();
    html.find("[data-action='faction-edit']").on("click", (e) => this._openFactionEditor(e.currentTarget.dataset.key));
    html.find("[data-action='faction-revert']").on("click", (e) => this._revertFaction(e.currentTarget.dataset.key));
    html.find("[data-action='faction-hide']").on("click", (e) => this._hideFaction(e.currentTarget.dataset.key));
    html.find("[data-control='faction-builtin']").on("change", (e) => {
      const key = e.currentTarget.value;
      if (key) this._openFactionEditor(key);
    });
    // Rival list search: DOM filter (no re-render → the input keeps focus).
    const applyMatrixSearch = (term) => {
      this.matrixSearch = term;
      const q = term.trim().toLowerCase();
      html.find("[data-rival-name]").each((_, el) => {
        el.style.display = !q || el.dataset.rivalName.includes(q) ? "" : "none";
      });
    };
    html.find("[data-control='matrix-search']").on("input", (e) => applyMatrixSearch(e.currentTarget.value));
    if (this.matrixSearch) applyMatrixSearch(this.matrixSearch);
  }
}
