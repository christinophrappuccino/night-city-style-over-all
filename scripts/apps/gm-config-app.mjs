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
 *  · Migration — the scoped sc.* → styleData migrator (M5, §5.4 Migration 002):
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
import { migrateScItems, resolveScopeItems, summarizeReport } from "../data/migrations/002-sc-effects-to-flags.mjs";
import { NCSOA_DIALOG } from "./components/register.mjs";
import { getEngineConfig } from "../services/engine-config.mjs";
import { rivalryPairs, areRivals, setRivalry } from "../services/faction-matrix.mjs";
import { getCustomContent, saveEntries, revertEntry, builtInMap, newKeyFor } from "../services/custom-content.mjs";
import { importPack, removePack, exportHomebrew, importedPacks } from "../services/content-pack-io.mjs";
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
import { updateStyleData } from "../data/flags.mjs";
import { renderTpl, saveFile } from "../compat.mjs";
import { CSV_SETS, csvSetList, exportCsv, planCsv, applyCsv } from "../services/csv-io.mjs";
import { cleanSignature, signatureSummary, SIGNATURE_CHROME } from "../engine/signature.mjs";
import { SC_SLOTS } from "../constants.mjs";
import { getUniforms } from "../services/uniforms.mjs";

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
    this.migrationScope = "all";
    this.migrationReport = null;     // last dry-run/convert report
    this.migrationWasDryRun = true;
    this.matrixFaction = null;       // §14.7 — the faction whose rivals are being edited
    this.matrixSearch = "";
  }

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: "ncsoa-config",
      classes: ["ncsoa", "ncsoa-config"],
      template: `modules/${MODULE_ID}/templates/gm-config.hbs`,
      title: "Style Over All — Config & Tuning",
      width: 640,
      height: 720,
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
        { id: "data", label: "Config Data", icon: "fa-database", active: this.currentTab === "data" },
        { id: "factions", label: "Factions", icon: "fa-handshake-slash", active: this.currentTab === "factions" },
        { id: "migration", label: "Migration", icon: "fa-wand-magic-sparkles", active: this.currentTab === "migration" },
        { id: "help", label: "Help", icon: "fa-circle-question", active: this.currentTab === "help" },
      ],
      tab: this.currentTab,
      isTuning: this.currentTab === "tuning",
      isData: this.currentTab === "data",
      isFactions: this.currentTab === "factions",
      isMigration: this.currentTab === "migration",
      isHelp: this.currentTab === "help",
      groups,
      hasOverrides: Object.keys(overlay).length > 0,
      overrideCount: this._countLeaves(overlay),
      tuning: this.currentTab === "tuning" ? this._tuningContext(overlay) : null,
      words: this.currentTab === "tuning" ? this._wordsContext() : null,
      configs,
      migration: this._migrationContext(),
      matrix: this.currentTab === "factions" ? this._matrixData() : null,
      yours: this.currentTab === "factions" ? this._yourFactionsData() : null,
      packs: this.currentTab === "data" ? importedPacks().map((p) => ({ ...p, summary: Object.entries(p.counts ?? {}).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(" · ") })) : null,
      keepMine: this.packKeepMine !== false,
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

  // ── Migration tab (M5) ──────────────────────────────────────────────────────

  _migrationContext() {
    const folders = (game.folders?.contents ?? []).filter((f) => f.type === "Item");
    const actors = (game.actors?.contents ?? []).filter((a) => a.type === "character" || a.type === "mook");
    const scopes = [
      { key: "all", name: "Everything (world items + all actors)" },
      { key: "world", name: "World items only" },
      { key: "actors", name: "All actors' items" },
      ...folders.map((f) => ({ key: `folder:${f.id}`, name: `Item folder: ${f.name}` })),
      ...actors.map((a) => ({ key: `actor:${a.id}`, name: `Actor: ${a.name}` })),
    ];
    const r = this.migrationReport;
    return {
      scopes: scopes.map((s) => ({ ...s, selected: s.key === this.migrationScope })),
      report: r && {
        summary: summarizeReport(r),
        wasDryRun: this.migrationWasDryRun,
        converted: r.converted,
        conflicts: r.conflicts,
        empty: r.empty,
        errors: r.errors,
        hasConverted: r.converted.length > 0,
        hasConflicts: r.conflicts.length > 0,
        hasEmpty: r.empty.length > 0,
        hasErrors: r.errors.length > 0,
      },
    };
  }

  _resolveScope() {
    const s = this.migrationScope;
    if (s?.startsWith("folder:")) return { folderId: s.slice(7) };
    if (s?.startsWith("actor:")) return { actorId: s.slice(6) };
    return s;
  }

  async _runMigration(dryRun) {
    if (!dryRun) {
      const confirmed = await Dialog.confirm({
        options: NCSOA_DIALOG,
        title: "Convert sc.* effects to Style Data flags?",
        content:
          "<p>Writes a <strong>styleData</strong> flag onto every item in the chosen scope that has legacy <code>sc.*</code> effects. " +
          "The effects are left in place but ignored from then on (flags win). Reads do not change.</p>",
      });
      if (!confirmed) return;
    }
    const items = resolveScopeItems(this._resolveScope());
    this.migrationReport = await migrateScItems(items, { dryRun });
    this.migrationWasDryRun = dryRun;
    ui.notifications?.info(`Style Over All ${dryRun ? "(dry run)" : "migration"}: ${summarizeReport(this.migrationReport)}`);
    this.render(false);
  }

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
    const counts = Object.entries(packCounts(pack)).filter(([, n]) => n).map(([k, n]) => `<li>${n} ${k}</li>`).join("");
    const again = importedPacks().some((p) => p.id === pack.id);
    const keepMine = this.packKeepMine !== false;
    const ok = await Dialog.confirm({
      options: NCSOA_DIALOG,
      title: `${again ? "Update" : "Import"} ${esc(pack.name ?? pack.id)}?`,
      content: `<p>${esc(pack.note ?? "")}</p><ul>${counts}</ul>
        <p>${keepMine ? "Anything you made or changed yourself is kept; the pack skips those." : "The pack overwrites matching entries, including your own changes."}
        ${again ? " This replaces what the earlier version of this pack brought." : ""} Clothing goes into a world Item folder named after the pack.</p>
        ${check.warnings.length ? `<details><summary>${check.warnings.length} warning(s)</summary><ul>${check.warnings.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></details>` : ""}`,
    });
    if (!ok) return;
    const r = await importPack(pack, { keepMine });
    ui.notifications?.info(`Imported ${pack.name ?? pack.id}: ${r.added} added, ${r.updated} updated${r.skipped.length ? `, ${r.skipped.length} kept as yours` : ""}; items ${r.items.created} new, ${r.items.updated} updated.`);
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
        await updateStyleData(item, { scSlot: r.to, regions: def.regions ?? [], layer: def.layer ?? 1, coverage: def.coverage ?? "major" });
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
    html.find("[data-action='pack-export']").on("click", () => this._exportHomebrew());
    html.find("[data-control='csv-set']").on("change", (e) => { this.csvSet = e.currentTarget.value; });
    html.find("[data-action='csv-export']").on("click", () => this._exportCsv());
    html.find("[data-action='csv-import']").on("click", () => html.find("[data-control='csv-file']").trigger("click"));
    html.find("[data-control='csv-file']").on("change", (e) => { this._importCsvFile(e.currentTarget.files?.[0]); e.currentTarget.value = ""; });
    html.find("[data-action='export-config']").on("click", (e) => this._exportConfig(e.currentTarget.dataset.key));
    html.find("[data-control='migration-scope']").on("change", (e) => { this.migrationScope = e.currentTarget.value; });
    html.find("[data-action='migrate-dry']").on("click", () => this._runMigration(true));
    html.find("[data-action='migrate-run']").on("click", () => this._runMigration(false));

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
