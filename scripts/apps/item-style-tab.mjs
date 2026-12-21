/**
 * item-style-tab.mjs — the Item Style Tab (M4, guide §8). Retires the sc.* AE
 * authoring workflow: author the §5.2 styleData flag on the CPR item sheet itself.
 *
 * Design pass 2 (2026-11-11, GM-approved mockup `05 - Dev/Style Over All - Design/item-tab-redesign-mockup.html`):
 * the tab answers the GM's questions top to bottom instead of mirroring the data model —
 *   1. How it reads (always visible; refreshed in place)
 *   2. Where it's worn (body zones, garment, layer, worn open/closed …; rare placement folded)
 *   3. What it says (faction / style / vibe … as tags with a 3-step strength; brand; dress register)
 *   4. Make and condition (fit, condition, modifications, colours, authenticity — the Tailor lives here)
 *   5. Fine-tuning, folded (cost, heat, armour, disguise DC, anti-style softening, exact tag numbers)
 * Players see it read-only (plus the Tailor) unless the world setting lets them edit.
 *
 * Injected via `renderItemSheet`, guarded on item type and the CPR system being active (§8.1). Field
 * definitions and option lists still come from config/style-tab-schema.mjs; the live preview runs
 * services/item-preview.mjs; sc.* read-through + convert (§8.4) use data/sc-keys.mjs. Writes use the shared
 * safe write; discrete controls re-render the tab body, typed values refresh only the read.
 * (V13/AppV2 note D2: injection mechanics differ; that change is isolated to THIS file.)
 */

import {
  MODULE_ID, FLAGS, CURRENT_SCHEMA, SETTINGS, FITS, FIT_LABELS, CONDITIONS, AUTHENTICITY, COVERAGE, SIDES,
  READ_PRIORITY_LABELS, FORMALITY_LABELS, WEAR_MODES, WEAR_MODE_TOGGLE, REGIONS, GARMENT_MODIFICATIONS,
} from "../constants.mjs";
import { getStyleData, updateStyleData } from "../data/flags.mjs";
import { hasScKeys, scSourcesFromAe, styleDataFromAe } from "../data/sc-keys.mjs";
import { buildTabSchema, humanize } from "../config/style-tab-schema.mjs";
import { getEngineConfig } from "../services/engine-config.mjs";
import { getTunables } from "../config/tunables.mjs";
import { previewItemCascade } from "../services/item-preview.mjs";
import { withSlotDefaults } from "../engine/slot-defaults.mjs";
import { formatStyleName } from "../engine/recommendations.mjs";
import * as cpr from "../data/cpr-adapter.mjs";
import { openTailorDialog } from "./tailor-dialog.mjs";
import { applyTailorOps, removeModification } from "../services/tailor.mjs";
import { renderTpl } from "../compat.mjs";
import { enhancePickers } from "./components/picker.mjs";
import { GARMENT_ICON_KINDS } from "../engine/garment-icon-list.mjs";
import { PRINTS, printPreviewUri } from "../engine/garment-prints.mjs";

/** The Print picker: every print with its picture, grouped (2026-12-13). */
function printOpts(current, colors = {}) {
  const look = { primary: colors.primary ?? "#2a2a33", accent: colors.accent ?? "#f2c400" };
  return [
    { value: "", label: "None", group: "", img: "", selected: !current },
    ...Object.entries(PRINTS).map(([k, p]) => ({ value: k, label: p.label, group: p.group, img: printPreviewUri(k, look), selected: k === current })),
  ];
}

/** Every garment icon as a choice (with its picture), the automatic one first. Grouped by family ("coat-duster" → Coat). */
function iconOpts(item, eff, current) {
  let look = "detailed"; try { look = game.settings.get("night-city-style-over-all", "garmentIconStyle") || "detailed"; } catch { /* default */ }
  const dir = `modules/night-city-style-over-all/${GARMENT_ICON_LOOKS[look] ?? GARMENT_ICON_LOOKS.detailed}`;
  const auto = item?.type === "armor" ? armorKind({ name: item.name, img: item.img }) : garmentKind(eff.scSlot, item?.name ?? "");
  const name = (k) => { const [fam, ...rest] = k.split("-"); return rest.length ? humanize(rest.join(" ")) : humanize(fam); };
  const group = (k) => (k.includes("-") ? humanize(k.split("-")[0]) : "Basics");
  return [
    { value: "", label: auto ? `Auto: ${name(auto)}` : "Auto", group: "", img: auto ? `${dir}/${auto}.svg` : "", selected: !current },
    ...GARMENT_ICON_KINDS.map((k) => ({ value: k, label: name(k), group: group(k), img: `${dir}/${k}.svg`, selected: k === current })),
  ];
}
import { garmentKind, armorKind, GARMENT_ICON_LOOKS } from "../engine/garment-color.mjs";

const TAB_KEY = "ncsoa-style";
const TEMPLATE = `modules/${MODULE_ID}/templates/item-style-tab.hbs`;
const EDITABLE_TYPES = new Set(["clothing", "cyberware", "weapon", "armor", "gear"]);

const isCprActive = () => game.system?.id === "cyberpunk-red-core";
const setting = (key, fallback) => { try { return game.settings.get(MODULE_ID, key); } catch { return fallback; } };

// ── dot-path helpers (operate on the working styleData copy) ────────────────
function getPath(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
function setPath(obj, path, value) {
  const keys = path.split(".");
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (typeof cur[keys[i]] !== "object" || cur[keys[i]] == null) cur[keys[i]] = {};
    cur = cur[keys[i]];
  }
  if (value === undefined) delete cur[keys[keys.length - 1]];
  else cur[keys[keys.length - 1]] = value;
}

/** Strip empties so the flag stays lean. */
function cleanStyleData(sd) {
  const out = {};
  for (const [k, v] of Object.entries(sd)) {
    if (v == null || v === "") continue;
    if (typeof v === "object" && !Array.isArray(v)) {
      const inner = cleanStyleData(v);
      if (Object.keys(inner).length) out[k] = inner;
    } else if (Array.isArray(v)) {
      if (v.length) out[k] = v;
    } else {
      out[k] = v;
    }
  }
  return out;
}

// ── vocabulary ──────────────────────────────────────────────────────────────
/** Layer steps (tunables.slots.slotDefaults: 0 skin-tight base … 4 outermost). */
const LAYERS = [["Skin", 0], ["Base", 1], ["Mid", 2], ["Outer", 3], ["Over", 4]];
/** Region chips in body order (the Wardrobe's rail, flattened). */
const REGION_LABELS = {
  head: "Head", eyes: "Eyes", face: "Face", neck: "Neck", torso: "Torso", back: "Back", arms: "Arms",
  hands: "Hands", waist: "Waist", legs: "Legs", feet: "Feet", accessory: "Accessory",
};
const REGION_ORDER = ["head", "eyes", "face", "neck", "torso", "back", "arms", "hands", "waist", "legs", "feet", "accessory"];
/** Which open/closed-style pair a garment usually flips between. */
const WEAR_PAIR_BY_SLOT = {
  jacket: "open", coat: "open", overshirt: "open", vest: "open", cloak: "open", shirt: "open", cape: "open",
  hood: "raised", mask: "raised", respirator: "raised", veil: "raised", scarf: "raised",
  bag: "slung", backpack: "slung", holster: "slung", sash: "slung",
};
/** 3-step tag strength: a hint · clear · defines the piece, as multiples of the field's usual strength. */
const STRENGTH_MULT = [0.5, 1, 2];
const TAG_FIELDS = [
  { key: "faction", label: "Faction", always: true },
  { key: "style", label: "Style", always: true },
  { key: "vibe", label: "Vibe", always: true },
  { key: "archetype", label: "Archetype" },
  { key: "district", label: "District" },
  { key: "chrome", label: "Chrome" },
];

function strengthLevel(v, d) {
  const a = Math.abs(v) / (d || 1);
  return a <= 0.75 ? 1 : a <= 1.5 ? 2 : 3;
}
function strengthValue(level, d, step = 1, sign = 1) {
  const raw = (d || 1) * STRENGTH_MULT[level - 1];
  const s = step || 1;
  return sign * Math.max(s, Math.round(raw / s) * s);
}
const seg = (path, current, pairs, { auto = null } = {}) => pairs.map(([label, value]) => ({
  label, value, path,
  on: current != null && String(current) === String(value),
  auto: current == null && auto != null && String(auto) === String(value),
}));

// ── render context ──────────────────────────────────────────────────────────

function buildContext(state) {
  const { working, item, canEdit } = state;
  const engine = getEngineConfig();
  const schema = buildTabSchema(engine);
  const fieldDef = Object.fromEntries(schema.sections.flatMap((s) => s.fields).map((f) => [f.key, f]));
  const T = getTunables();
  const eff = withSlotDefaults(working, { name: item.name, cprType: item.type === "clothing" ? cpr.getClothingSlot(item) : null }, T.slots ?? {});
  const defaulted = new Set(eff._defaulted ?? []);
  const preview = previewItemCascade(working);
  const g = preview.groups;

  // 1 — How it reads
  const labelOf = (key, list) => (fieldDef[key]?.options ?? []).find((o) => o.value === list)?.label ?? humanize(list);
  const topFaction = Object.entries(working.faction ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0];
  // No authored style: the garment's own CPR style still reads (it counts in every outfit read), so say that rather
  // than "No read yet" on every plain CPR item and every drop piece.
  const cprStyle = item.type === "clothing" ? cpr.getClothingStyle(item) : null;
  const topStyle = g.styles[0] ? formatStyleName(g.styles[0].key) : cprStyle ? formatStyleName(cprStyle) : null;
  const topArch = g.archetypes[0]?.label ?? null;
  const headline = topStyle
    ? { main: topStyle, lean: topFaction ? labelOf("faction", topFaction) : topArch }
    : topFaction ? { main: labelOf("faction", topFaction), lean: null }
      : topArch ? { main: topArch, lean: null } : null;
  const sc = Object.fromEntries(g.scalars.map((r) => [r.key, r.value]));
  const facts = [];
  if (sc.heat) facts.push({ k: "Heat", v: `${sc.heat > 0 ? "+" : ""}${sc.heat}` });
  if (sc.cost) facts.push({ k: "Looks like", v: `${Number(sc.cost).toLocaleString()} eb` });
  if (sc.armor) facts.push({ k: "Looks armoured", v: `${sc.armor > 0 ? "+" : ""}${sc.armor}` });
  if (sc.disguiseDC) facts.push({ k: "Disguise DC", v: `${sc.disguiseDC > 0 ? "+" : ""}${sc.disguiseDC}` });
  if (working.formality != null) facts.push({ k: "", v: `${FORMALITY_LABELS[working.formality] ?? ""} dress` });
  const layerWord = LAYERS.find(([, v]) => v === eff.layer)?.[0];
  const stamps = [];
  if (layerWord) stamps.push({ word: [layerWord.toUpperCase(), eff.wearMode ? humanize(eff.wearMode).toUpperCase() : null].filter(Boolean).join(" · "), kind: "" });
  if (working.fit) stamps.push({ word: (FIT_LABELS[working.fit] ?? humanize(working.fit)).toUpperCase(), kind: working.fit === "tailored" ? "ok" : "" });
  if (working.condition) stamps.push({ word: working.condition.toUpperCase(), kind: working.condition === "pristine" ? "ok" : working.condition === "worn" ? "amber" : "hot" });
  if (working.authenticity) stamps.push({ word: working.authenticity === "counterfeit" ? "FAKE LABEL" : "GENUINE", kind: working.authenticity === "counterfeit" ? "hot" : "" });
  const signals = [
    ...g.archetypes.slice(0, 2).map((r) => `${r.label} ${r.value > 0 ? "+" : ""}${r.value}`),
    ...g.styles.slice(0, 3).map((r) => `${formatStyleName(r.key)} ${r.value > 0 ? "+" : ""}${r.value}`),
    ...g.vibe.slice(0, 2).map((r) => `${r.label} ${r.value > 0 ? "+" : ""}${r.value}`),
  ];

  // 2 — Where it's worn
  const mainRegion = working.region ?? null;
  const authoredRegions = new Set(working.regions ?? []);
  const autoRegions = defaulted.has("regions") ? new Set(eff.regions ?? []) : new Set();
  const zones = REGION_ORDER.filter((r) => REGIONS.includes(r)).map((r) => ({
    key: r, label: REGION_LABELS[r] ?? humanize(r),
    main: r === mainRegion,
    also: r !== mainRegion && authoredRegions.has(r),
    auto: !mainRegion && !authoredRegions.size && autoRegions.has(r),
  }));
  const pairStart = WEAR_PAIR_BY_SLOT[eff.scSlot] ?? (working.wearMode && WEAR_MODE_TOGGLE[working.wearMode]
    ? (["open", "raised", "on", "slung"].includes(working.wearMode) ? working.wearMode : WEAR_MODE_TOGGLE[working.wearMode]) : "on");
  const wearPair = [pairStart, WEAR_MODE_TOGGLE[pairStart]].filter(Boolean);

  const selectOpts = (key, current, { blank = "—" } = {}) => {
    const options = (fieldDef[key]?.options ?? []).map((o) => ({ ...o, selected: String(o.value) === String(current) }));
    if (current != null && current !== "" && !options.some((o) => o.selected)) options.push({ value: current, label: `${humanize(String(current))} (custom)`, selected: true });
    return [{ value: "", label: blank, selected: current == null || current === "" }, ...options];
  };

  // 3 — What it says
  const tagRows = TAG_FIELDS.map((t) => {
    const def = fieldDef[t.key] ?? {};
    const d = def.defaultStrength ?? 1;
    const map = working[t.key] && typeof working[t.key] === "object" ? working[t.key] : {};
    const tags = Object.entries(map).map(([k, v]) => {
      const level = strengthLevel(v, d);
      return {
        mapkey: k, label: (def.options ?? []).find((o) => o.value === k)?.label ?? humanize(k), value: v, neg: v < 0,
        pips: [1, 2, 3].map((n) => ({ n, on: n <= level })),
      };
    });
    const used = new Set(Object.keys(map));
    return {
      key: t.key, label: t.label, path: def.path ?? t.key, always: !!t.always || tags.length > 0, tags,
      defaultStrength: d, step: def.step ?? 1,
      addOptions: (def.options ?? []).filter((o) => !used.has(o.value)),
    };
  });
  const hiddenTagRows = tagRows.filter((r) => !r.always);

  // 4 — Make and condition
  const tunMods = T.tailor?.modifications ?? {};
  const mods = new Set(working.modifications ?? []);
  const modChips = GARMENT_MODIFICATIONS.map((k) => ({ key: k, label: tunMods[k]?.label ?? humanize(k), on: mods.has(k) }));

  // 5 — Fine-tuning
  const num = (key, label, hint = null) => {
    const f = fieldDef[key] ?? {};
    return { key, label, hint, path: f.path ?? key, value: working[f.path ?? key] ?? "", step: f.step ?? 1, min: f.min, max: f.max, placeholder: f.placeholder ?? "" };
  };
  const exact = tagRows.flatMap((r) => r.tags.map((t) => ({ path: r.path, mapkey: t.mapkey, label: `${r.label}: ${t.label}`, value: t.value, step: r.step })));

  return {
    canEdit, isGM: !!game.user?.isGM,
    itemName: item.name, itemImg: item.img,
    isReadthrough: state.mode === "readthrough",
    scSources: state.scSources,
    source: working._source || null,
    read: {
      headline, facts, stamps, signals, hasSignal: preview.hasSignal,
      empty: !headline && !preview.hasSignal,
    },
    where: {
      zones,
      garment: selectOpts("scSlot", working.scSlot, { blank: eff.scSlot && defaulted.has("scSlot") ? `${humanize(eff.scSlot)} (guessed)` : "—" }),
      icon: iconOpts(item, eff, working.iconKind),
      layers: seg("layer", working.layer, LAYERS, { auto: defaulted.has("layer") ? eff.layer : null }),
      wear: seg("wearMode", working.wearMode, wearPair.map((m) => [humanize(m), m])),
      wearOther: working.wearMode && !wearPair.includes(working.wearMode) ? humanize(working.wearMode) : null,
      coverage: seg("coverage", working.coverage, COVERAGE.map((c) => [humanize(c), c]), { auto: defaulted.has("coverage") ? eff.coverage : null }),
      sides: seg("side", working.side, SIDES.map((s) => [humanize(s), s])),
      priority: seg("readPriority", working.readPriority, READ_PRIORITY_LABELS.map((l, i) => [l, i])),
      anchored: selectOpts("anchoredTo", working.anchoredTo, { blank: "Nothing" }),
      wearAll: [{ value: "", label: "—", selected: !working.wearMode }, ...WEAR_MODES.map((m) => ({ value: m, label: humanize(m), selected: m === working.wearMode }))],
    },
    says: {
      rows: tagRows.filter((r) => r.always),
      hiddenRows: hiddenTagRows,
      brand: selectOpts("brand", working.brand, { blank: "No label" }),
      formality: seg("formality", working.formality, FORMALITY_LABELS.map((l, i) => [l, i])),
    },
    make: {
      fits: seg("fit", working.fit, FITS.map((f) => [FIT_LABELS[f] ?? humanize(f), f])),
      conditions: seg("condition", working.condition, CONDITIONS.map((c) => [humanize(c), c])),
      auth: seg("authenticity", working.authenticity, AUTHENTICITY.map((a) => [a === "counterfeit" ? "Counterfeit" : "Genuine", a])),
      mods: modChips,
      pattern: selectOpts("pattern", working.pattern, { blank: "From the name" }),
      material: selectOpts("material", working.material, { blank: "From the name" }),
      print: printOpts(working.print, working.colors),
      colors: { primary: working.colors?.primary ?? "#141414", accent: working.colors?.accent ?? "#b90202", hasPrimary: !!working.colors?.primary, hasAccent: !!working.colors?.accent, tint: !!working.colors?.recolorIcon },
    },
    tune: {
      nums: [
        num("cost", "Cost (eb)"), num("heat", "Heat", "− cools, + raises"), num("armor", "Looks armoured", "how it reads, no SP"),
        num("disguiseDc", "Disguise DC"), num("antiStyleSuppress", "Softens anti-style", "0 to 1"),
      ],
      exact,
    },
  };
}

// ── tab injection ─────────────────────────────────────────────────────────

function findSheetParts($html) {
  // CPR item sheet: nav.navtabs-item.cpr-tabs + .item-bottom-content-section.
  const nav = $html.find('nav.cpr-tabs, nav.navtabs-item, nav.sheet-tabs, nav.tabs, .tabs[data-group="primary"]').first();
  const body = $html.find(".item-bottom-content-section, section.sheet-body, .sheet-body").first();
  return { nav: nav.length ? nav : null, body: body.length ? body : null };
}

// ── the controller (one per open sheet render) ──────────────────────────────

/**
 * What a sheet remembers across its own re-renders (2026-11-13, GM: changing a colour or material jumped back to the
 * top and to the Description tab). A save updates the item, CPR redraws the whole sheet and a fresh controller is
 * made, so the Style tab being open, the open folds and the scroll positions live here, keyed by the sheet app.
 */
const SHEET_MEMO = new WeakMap();
const memoOf = (app) => { let m = SHEET_MEMO.get(app); if (!m) { m = { styleActive: false, open: new Set(), scroll: [] }; SHEET_MEMO.set(app, m); } return m; };
/** The scrolling boxes around the tab (the tab body, the window content), outermost last. */
function scrollers($section) {
  const out = [];
  for (let el = $section?.[0]; el && !el.classList?.contains("window-app"); el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight + 1) out.push(el);
  }
  return out;
}

class ItemStyleTabController {
  constructor(app, $html) {
    this.app = app;
    this.item = app.item;
    this.$html = $html;
    const flag = getStyleData(this.item);
    const hasFlag = flag !== undefined;
    this.mode = !hasFlag && hasScKeys(this.item) ? "readthrough" : "edit";
    this.scSources = this.mode === "readthrough" ? scSourcesFromAe(this.item) : [];
    this.working = flag ? foundry.utils.deepClone(flag) : {};
    this.canEdit = !!game.user?.isGM || (this.item.isOwner && !!setting(SETTINGS.PLAYERS_EDIT_STYLE, false));
    this._debounce = null;
    this.memo = memoOf(app);
    this._open = this.memo.open; // folds the GM opened, kept across re-renders (and across the sheet's own redraws)
  }

  /** Note where the GM is (tab open, scroll) just before a write makes the sheet redraw. */
  _remember() {
    if (!this.$section) return;
    this.memo.styleActive = this.$section.hasClass("active");
    this.memo.scroll = scrollers(this.$section).map((el) => ({ cls: el.className, top: el.scrollTop }));
  }

  /** After a redraw: back to the Style tab and the same scroll. */
  _restore() {
    if (!this.memo.styleActive) return;
    this._activate();
    const want = this.memo.scroll ?? [];
    const apply = () => {
      const now = scrollers(this.$section);
      for (const s of want) {
        const el = now.find((e) => e.className === s.cls);
        if (el) el.scrollTop = s.top;
      }
    };
    apply();
    requestAnimationFrame(apply); // after CPR's own post-render work
    setTimeout(apply, 60);
  }

  get state() { return { working: this.working, item: this.item, mode: this.mode, scSources: this.scSources, canEdit: this.canEdit }; }

  async inject() {
    if (this.$html.find(".ncsoa-tab-link").length) return; // already injected this render
    const { nav, body } = findSheetParts(this.$html);
    if (!nav || !body) {
      console.warn(`${MODULE_ID} | Item Style Tab: could not locate sheet tab/body for ${this.item.name}; skipping injection.`);
      return;
    }
    // Match CPR's nav markup (link wrapped in .tab-pink-underlay) so it styles natively.
    nav.append(
      `<div class="tab-pink-underlay ncsoa-tab-underlay"><a class="tab-label text-small tab-indent ncsoa-tab-link" data-tab="${TAB_KEY}" title="Style Over All">Style</a></div>`
    );
    this.$section = $(`<div class="tab ncsoa ncsoa-style-tab" data-tab="${TAB_KEY}" data-group="primary"></div>`); // look: body.ncsoa-cpr-look
    body.append(this.$section);
    this.$link = nav.find(`a.ncsoa-tab-link[data-tab="${TAB_KEY}"]`);

    // Manual activation: the sheet's Tabs controller binds at render and won't know about links added afterward.
    this.$link.on("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); this._activate(); this.memo.styleActive = true; });
    nav.find("a[data-tab]").not(this.$link).on("click", () => { this._deactivate(); this.memo.styleActive = false; this.memo.scroll = []; });

    await this._renderBody();
    this._restore();
  }

  _activate() {
    const { nav, body } = findSheetParts(this.$html);
    nav?.find("a[data-tab]").removeClass("active");
    this.$link.addClass("active");
    body?.find(".tab").removeClass("active");
    this.$section.addClass("active");
  }
  _deactivate() { this.$link.removeClass("active"); this.$section.removeClass("active"); }

  async _renderBody() {
    const html = await renderTpl(TEMPLATE, buildContext(this.state));
    this.$section.html(html);
    for (const id of this._open) this.$section.find(`details[data-fold="${id}"]`).attr("open", true);
    this._bind();
  }

  /** Re-render only the read at the top (cheap path for typed values). */
  async _refreshPreview() {
    const html = await renderTpl(TEMPLATE, buildContext(this.state));
    const $fresh = $("<div>").html(html).find(".ncsoa-ist-preview");
    this.$section.find(".ncsoa-ist-preview").replaceWith($fresh);
  }

  _persist(immediate = false) {
    clearTimeout(this._debounce);
    const write = () => {
      this._remember();
      const clean = cleanStyleData(this.working);
      clean.schema = CURRENT_SCHEMA;
      if (!clean._source) clean._source = "manual";
      this.working = clean;
      updateStyleData(this.item, clean); // the shared safe write diffs vs storage
    };
    if (immediate) write();
    else this._debounce = setTimeout(write, 400);
  }

  /** A discrete change: save now and redraw the tab. */
  async _commit() {
    this._persist(true);
    await this._renderBody();
    this._activate();
  }

  _bind() {
    const root = this.$section;
    root.find("details[data-fold]").on("toggle", (ev) => {
      const el = ev.currentTarget;
      if (el.open) this._open.add(el.dataset.fold); else this._open.delete(el.dataset.fold);
    });

    // Tailor (§15.1): open to owners even when the tab is read-only. Reload the working copy after.
    root.find('[data-action="open-tailor"]').on("click", async () => {
      const applied = await openTailorDialog(this.item);
      if (applied) {
        this.working = foundry.utils.deepClone(getStyleData(this.item) ?? {});
        await this._renderBody();
        this._activate();
      }
    });
    root.find('[data-action="convert"]').on("click", () => this._onConvert());
    if (!this.canEdit) return;

    // Typed values: number / colour / select fields.
    root.find("[data-path][data-control]").on("change", (ev) => this._onValueChange(ev.currentTarget));

    // Segmented buttons: click to set, click the lit one again to clear.
    root.find("[data-seg]").on("click", (ev) => {
      const { seg: path, value, on } = ev.currentTarget.dataset;
      const numeric = ["layer", "readPriority", "formality"].includes(path);
      setPath(this.working, path, on === "1" ? undefined : numeric ? Number(value) : value);
      this._commit();
    });

    // Body zones: off → main (or "also" when there's already a main) · also → main · main → off.
    root.find("[data-zone]").on("click", (ev) => {
      const r = ev.currentTarget.dataset.zone;
      const regions = new Set(this.working.regions ?? []);
      const main = this.working.region ?? null;
      if (r === main) { regions.delete(r); this.working.region = undefined; }
      else if (regions.has(r)) { if (main) regions.add(main); this.working.region = r; regions.add(r); }
      else if (!main) { this.working.region = r; regions.add(r); }
      else regions.add(r);
      if (this.working.region === undefined) delete this.working.region;
      this.working.regions = regions.size ? [...regions] : undefined;
      if (!this.working.regions) delete this.working.regions;
      this._commit();
    });

    // Tags: strength pips, remove, add.
    root.find("[data-pip]").on("click", (ev) => {
      const { path, mapkey, pip, d, step } = ev.currentTarget.dataset;
      const map = getPath(this.working, path) || {};
      const sign = (map[mapkey] ?? 1) < 0 ? -1 : 1;
      map[mapkey] = strengthValue(Number(pip), Number(d), Number(step), sign);
      setPath(this.working, path, map);
      this._commit();
    });
    root.find('[data-action="remove-map"]').on("click", (ev) => {
      const { path, mapkey } = ev.currentTarget.dataset;
      const map = getPath(this.working, path) || {};
      delete map[mapkey];
      setPath(this.working, path, Object.keys(map).length ? map : undefined);
      this._commit();
    });
    root.find("select.ncsoa-ist-addsel").on("change", (ev) => {
      const el = ev.currentTarget;
      if (!el.value) return;
      const map = getPath(this.working, el.dataset.path) || {};
      map[el.value] = Number(el.dataset.d) || 1;
      setPath(this.working, el.dataset.path, map);
      this._commit();
    });
    // Exact numbers (Fine-tuning).
    root.find("input[data-mapkey]").on("change", (ev) => {
      const { path, mapkey } = ev.currentTarget.dataset;
      const v = Number(ev.currentTarget.value);
      const map = getPath(this.working, path) || {};
      if (Number.isNaN(v) || v === 0) delete map[mapkey];
      else map[mapkey] = v;
      setPath(this.working, path, Object.keys(map).length ? map : undefined);
      this._commit();
    });

    // Modification chips: the same effects as the Tailor (armoured lining looks more armoured …), and taken back off again.
    root.find("[data-mod]").on("click", (ev) => {
      const k = ev.currentTarget.dataset.mod;
      const has = (this.working.modifications ?? []).includes(k);
      this.working = has ? removeModification(this.working, k).styleData : applyTailorOps(this.working, { addModifications: [k] }).styleData;
      this._commit();
    });

    enhancePickers(root); // long lists (garment, brand, every "+ Add") become searchable
  }

  _onValueChange(el) {
    const path = el.dataset.path;
    const control = el.dataset.control;
    let value;
    if (control === "checkbox") value = el.checked ? true : undefined;
    else if (control === "scalar") { const n = Number(el.value); value = el.value === "" || Number.isNaN(n) ? undefined : n; }
    else value = el.value === "" ? undefined : el.value;
    setPath(this.working, path, value);
    if (control === "select" || control === "checkbox") { this._commit(); return; }
    this._persist();
    this._refreshPreview();
  }

  async _onConvert() {
    const converted = styleDataFromAe(this.item);
    if (!converted) { ui.notifications?.warn("No sc.* effects to convert."); return; }
    await this.item.update(
      { [`flags.${MODULE_ID}.${FLAGS.STYLE_DATA}`]: converted },
      { render: false }
    );
    ui.notifications?.info(`Converted ${this.item.name}'s sc.* effects to Style Data. The effects remain but are now ignored.`);
    this.mode = "edit";
    this.scSources = [];
    this.working = converted;
    await this._renderBody();
    this._activate();
  }
}

/**
 * `renderItemSheet` hook handler. Guards on type + system, then injects the tab.
 * Exported for registration in main.mjs.
 */
export function injectItemStyleTab(app, html /*, data */) {
  try {
    const item = app?.item;
    if (!item || !EDITABLE_TYPES.has(item.type) || !isCprActive()) return;
    const $html = html instanceof jQuery ? html : $(html);
    const controller = new ItemStyleTabController(app, $html);
    controller.inject(); // async; fire-and-forget (sheet already rendered)
  } catch (e) {
    console.error(`${MODULE_ID} | Item Style Tab injection failed:`, e);
  }
}
