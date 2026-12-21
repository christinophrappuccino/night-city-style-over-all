/**
 * wardrobe-app.mjs — the interactive Wardrobe (M6, guide §7): build → preview →
 * apply an outfit from one window, without the CPR sheet.
 *
 * Three columns (§7.2):
 *  · Slot Grid — one cell per CPR clothing slot; shows the (staged) occupant +
 *    its headline contribution chip; click to focus a slot, × to stage it empty.
 *  · Live Profile — the engine's output for the PREVIEWED set: style/cohesion/
 *    heat/danger cards (with deltas vs the committed outfit while dirty),
 *    archetype read, chrome, breakdown.
 *  · Closet — owned/reserve clothing, filtered by the focused slot + search;
 *    click to stage into its slot.
 *
 * Stage vs Commit (§7.3): staging builds a hypothetical item list (zero writes)
 * through services/wardrobe-staging.mjs and previews it via the M6.1 engine seam
 * `computeActorReads(actor, {items})`. Commit applies every staged slot in ONE
 * batched `updateEmbeddedDocuments` call. Dirty bar offers Apply / Revert.
 *
 * V1 Application by decision D2 (AppV2 migration isolated to apps/, M9).
 *
 * Spec: SC-Module-Architecture-Guide.md §7.2–7.3, §6 M6, §19, §4.1 (Layer Rule)
 */

import { MODULE_ID, SETTINGS, WEAR_MODE_TOGGLE, VERDICTS } from "../constants.mjs";
import * as cpr from "../data/cpr-adapter.mjs";
import { dualReadStyleData } from "../data/sc-keys.mjs";
import { patchStyleData, getStyleData, activeSceneStyle } from "../data/flags.mjs";
import { getTunables } from "../config/tunables.mjs";
import { composeHeadline } from "../engine/headline.mjs";
import { observerOptions, resolveObserver, applyObserverLens } from "../services/observers.mjs";
import { postLookbook, postDisguiseRoll } from "../services/chat-cards.mjs";
import { ringView } from "./components/charts.mjs";
import { CLOTHING_SLOTS } from "../engine/collect.mjs";
import { formatStyleName } from "../engine/recommendations.mjs";
import { computeActorReads, readModel } from "../services/style-reads.mjs";
import { sceneActors as listSceneActors, actorKey, domKey } from "../services/scene-actors.mjs";
import { computeFit, computeDisguiseRoll } from "../services/red-context.mjs";
import { buildStyleSummary, sceneContext } from "../engine/summary.mjs";
import { BODY_ZONES, zoneOf, withSlotDefaults } from "../engine/slot-defaults.mjs";
import { bindFolds } from "./components/folds.mjs";
import { enhancePickers } from "./components/picker.mjs";

/** A CPR clothing slot or scSlot → the body zone it opens (for api.openWardrobe(actor, { slot })). */
function zoneForSlot(slot) {
  const sd = withSlotDefaults({}, { name: "", cprType: slot }, getTunables().slots ?? {});
  const regions = sd.regions ?? getTunables().slots?.slotDefaults?.[slot]?.regions ?? [];
  return zoneOf(regions);
}
import { getEngineConfig } from "../services/engine-config.mjs";
import { normalizeStaged, buildStagedItems, buildCommitUpdates, stagingKey } from "../services/wardrobe-staging.mjs";
import { fireApiHook, API_HOOKS } from "../api-hooks.mjs";
import { iconFor, garmentIconFor } from "../services/icon-color.mjs";
import { snapshotOutfit, makePreset, outfitToStaged, addOutfit, removeOutfit, renameOutfit, updateOutfitItems, duplicateOutfit } from "../services/outfits.mjs";
import { getStyleTemplates, setStyleTemplates, snapshotTemplateEntries, applyQuickDress } from "../services/quick-dress.mjs";
import { getUniforms, setUniforms, buildUniformFromReads, wearUniform } from "../services/uniforms.mjs";
import { bestUniformMatch } from "../engine/uniforms.mjs";
import { getOutfits, setOutfits } from "../data/flags.mjs";
import { openTailorDialog } from "./tailor-dialog.mjs";
import { careOpen, careClosedReason, swapLayers } from "../services/care.mjs";
import { zoneFigure } from "./components/zone-figure.mjs";
import { humanize } from "../config/style-tab-schema.mjs";
import { NCSOA_DIALOG, openGlossaryDialog } from "./components/register.mjs";
import { esc } from "../compat.mjs";
import { affiliationView, rivalColoursWarning } from "./components/affiliation-view.mjs";

const SLOT_LABELS = {
  top: "Top", bottoms: "Bottoms", jacket: "Jacket", footwear: "Footwear", hats: "Hat",
  glasses: "Glasses", mirrorshades: "Mirrorshades", contactLenses: "Contacts", jewelry: "Jewelry",
};

const CHROME_LABELS = {
  visible_chrome: "Visible Chrome", hidden_chrome: "Hidden Chrome", fashionware: "Fashionware",
  bioware: "Bioware", borgware: "Borgware", uncategorized: "Other", none: "None",
};

const CHROME_DISPLAY_CATS = ["visible_chrome", "hidden_chrome", "fashionware", "bioware", "borgware"];

const HEAT_CLASS = { COLD: "cold", WARM: "warm", HOT: "hot", BLAZING: "blazing" };

const BREAKDOWN_LABELS = {
  clothing: "Clothing cost", cyberware: "Cyberware cool", fashionware: "Fashionware",
  accessories: "Accessories", synergy: "Style synergy",
};

/** Headline contribution chip for an item: strongest authored signal, or the CPR style. */
function headlineChip(item, factionsConfig) {
  const { styleData } = dualReadStyleData(item);
  if (styleData) {
    const top = (field) => {
      const entries = Object.entries(styleData[field] ?? {}).filter(([, v]) => v);
      if (!entries.length) return null;
      return entries.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
    };
    const faction = top("faction");
    if (faction) {
      const label = factionsConfig?.FACTIONS?.[faction[0]]?.label || humanize(faction[0]);
      return `${faction[1] > 0 ? "+" : ""}${faction[1]} ${label}`;
    }
    const style = top("style");
    if (style) return `${style[1] > 0 ? "+" : ""}${style[1]} ${formatStyleName(style[0])}`;
  }
  const cprStyle = cpr.getClothingStyle(item);
  return cprStyle ? formatStyleName(cprStyle) : null;
}

/** Signed delta cell for the headline cards ("higher is better" flips per metric). */
function delta(staged, base, { higherIsBetter = true } = {}) {
  const d = staged - base;
  if (!d) return null;
  return {
    text: `${d > 0 ? "+" : ""}${d}`,
    cls: (d > 0) === higherIsBetter ? "good" : "bad",
  };
}

export class WardrobeApp extends Application {
  /**
   * @param {object} actor CPR actor document
   * @param {object} [options] Application options
   * @param {object[]} [options.sceneActors] fixed room for the heat outlier (default: the live scene)
   */
  constructor(actor, options = {}) {
    super(options);
    this.actor = actor;
    /** A caller-fixed room, or null = read the live scene on every render (tokens come and go). */
    this._roomOverride = options.sceneActors ?? null;
    /** Staged changes: { <slot>: itemId|null } — null stages the slot empty. */
    this.staged = {};
    /** Closet filter: the focused slot key, or null for all. */
    this.focusSlot = null;
    this.closetSearch = "";
    /** §24 lens: preview the staged look as a chosen observer sees it. */
    this.lens = "observed"; // R3: the Wardrobe always shows what an observer reads (the street by default)
    this.observerSel = "street";
    this.zone = "torso";     // R3: the body zone open on the right
    this.passAs = "";        // R3: the faction being impersonated ("" = none)
    // Tabs (2026-11-12): Dress · Pass as · Outfits · Full read · GM; each user's last tab is remembered.
    this.tab = (() => { try { return globalThis.localStorage?.getItem(`ncsoa.wardrobe.tab.${game.user?.id}`) || "dress"; } catch { return "dress"; } })();
    // One window per actor (unique element id; re-open focuses the existing one).
    this.options.id = `ncsoa-wardrobe-${domKey(actor)}`;
  }

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: "ncsoa-wardrobe",
      classes: ["ncsoa", "ncsoa-wardrobe"],
      template: `modules/${MODULE_ID}/templates/wardrobe.hbs`,
      width: 900,
      height: 820,
      scrollY: [".window-content", ".ncsoa-wd-pane"], // R3: live refresh keeps your place
      resizable: true,
      title: "Wardrobe",
    });
  }

  get title() {
    return `Wardrobe — ${this.actor?.name ?? "Unknown"}`;
  }

  get isDirty() {
    return Object.keys(this.staged).length > 0;
  }

  /** The room: the people on the scene, this actor first (services/scene-actors.mjs). Read live. */
  get sceneActors() {
    return this._roomOverride ?? listSceneActors({ self: this.actor });
  }

  /** One window per actor: re-opening focuses the open one (staging survives) instead of
   *  rendering a second copy into the same DOM id. Keyed by UUID so unlinked tokens get their own. */
  static _instances = new Map();

  static openForActor(actor, { observer = null, slot = null, fold = null } = {}) {
    if (!actor) return null;
    const key = actorKey(actor);
    let app = this._instances.get(key);
    if (!app) {
      app = new WardrobeApp(actor);
      this._instances.set(key, app);
    }
    if (observer) { app.observerSel = observer; app.lens = "observed"; }
    if (slot) app.zone = zoneForSlot(slot);
    if (fold) { app._folds ??= new Map(); app._folds.set(fold, true); }
    if (["pass", "outfits", "full", "gm"].includes(fold)) app.tab = fold; // the old folds are tabs now
    app.render(true);
    if (app.rendered) app.bringToTop();
    return app;
  }

  async close(options) {
    WardrobeApp._instances.delete(actorKey(this.actor));
    return super.close(options);
  }

  getData() {
    const config = getEngineConfig();
    const realItems = cpr.getItems(this.actor);
    this.staged = normalizeStaged(realItems, this.staged);

    const room = this.sceneActors; // once per render
    let reads, baseline;
    try {
      const stagedItems = buildStagedItems(realItems, this.staged);
      const ctx = { sceneActors: room };
      reads = computeActorReads(this.actor, { ...ctx, config, items: stagedItems });
      baseline = this.isDirty ? computeActorReads(this.actor, { ...ctx, config }) : null;
    } catch (e) {
      console.error("Night City: Style Over All | Wardrobe compute failed:", e);
      return { error: true, actorName: this.actor?.name ?? "Unknown" };
    }

    const { collected, cyberwareData, styleRating, cohesion, dripRating, heat, danger, archetypes, chromeProfile } = reads;

    // ── Left: slot grid (the staged view) ─────────────────────────────────────
    // Per-item slot-model detail from the staged run: wearMode (live toggle
    // §27.6) + physical visibility (covered badge §27.3).
    const visById = new Map((reads.visibility?.items ?? []).map((v) => [v.id, v]));
    const itemById = new Map(realItems.map((i) => [i.id, i]));
    const slots = CLOTHING_SLOTS.map((slot) => {
      const p = collected.parts[slot] || { worn: false };
      const occupant = p.id ? itemById.get(p.id) : null;
      const vis = p.id ? visById.get(p.id) : null;
      const toggleTo = vis ? WEAR_MODE_TOGGLE[vis.wearMode] ?? null : null;
      return {
        slot,
        label: SLOT_LABELS[slot] || slot,
        worn: !!p.worn,
        name: p.worn ? p.name : "Empty",
        img: p.worn ? p.img : null,
        itemId: p.id || null,
        chip: occupant ? headlineChip(occupant, config.factions) : null,
        cost: p.worn ? p.cost || 0 : null,
        isStaged: slot in this.staged,
        focused: this.focusSlot === slot,
        // §27.6 live toggle — only modes in a symmetric pair flip.
        wear: toggleTo ? { mode: vis.wearMode, next: toggleTo, label: humanize(vis.wearMode) } : null,
        // §27.3 — under another layer; the street doesn't get this piece.
        covered: vis && vis.visibility < 1
          ? { pct: Math.round(vis.visibility * 100), by: vis.coveredBy.join(", ") }
          : null,
      };
    });

    // ── Right: closet (everything not occupying its slot in the staged view) ──
    const occupantIds = new Set(Object.values(collected.parts).map((p) => p.id).filter(Boolean));
    const closet = realItems
      .filter((i) => i.type === cpr.ITEM_TYPE.CLOTHING && !occupantIds.has(i.id))
      .filter((i) => !this.focusSlot || cpr.getClothingSlot(i) === this.focusSlot)
      .map((i) => {
        const slot = cpr.getClothingSlot(i);
        return {
          id: i.id,
          name: i.name,
          nameLower: i.name.toLowerCase(),
          img: i.img,
          slotLabel: SLOT_LABELS[slot] || slot,
          styleLabel: cpr.getClothingStyle(i) ? formatStyleName(cpr.getClothingStyle(i)) : null,
          cost: cpr.getPrice(i),
          chip: headlineChip(i, config.factions),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    // ── Center: live profile (+ deltas vs the committed outfit while dirty) ──
    const bd = styleRating.breakdown || {};
    const breakdown = Object.keys(BREAKDOWN_LABELS)
      .filter((k) => bd[k])
      .map((k) => ({ label: BREAKDOWN_LABELS[k], raw: bd[k].raw, weighted: bd[k].weighted }));
    const bonuses = Object.entries(styleRating.bonuses || {})
      .filter(([, v]) => v)
      .map(([k, v]) => ({ label: k.replace(/_/g, " "), value: v }));
    const roleAlign = styleRating.roleAlignment?.label
      ? { label: styleRating.roleAlignment.label, mult: styleRating.roleAlignment.multiplier, role: styleRating.roleAlignment.roleName }
      : null;

    const chromeItems = [];
    for (const cat of CHROME_DISPLAY_CATS) {
      for (const c of cyberwareData[cat] || []) chromeItems.push({ name: c.name, category: CHROME_LABELS[cat] });
    }

    const topArchetypes = (archetypes || []).slice(0, 3).map((a) => ({
      label: a.label || a.key,
      confidence: Math.round(a.confidence ?? a.score ?? 0),
    }));

    // ── Outfit presets (§7.4) ─────────────────────────────────────────────────
    const wornNow = new Set(snapshotOutfit(buildStagedItems(realItems, this.staged)).map((e) => e.itemId));
    const savedOutfits = getOutfits(this.actor);
    const outfits = savedOutfits.map((o) => {
      const entries = o.items ?? [];
      const missing = entries.filter((e) => !itemById.has(e.itemId)).length;
      const isWorn = entries.length > 0 && entries.length === wornNow.size && entries.every((e) => wornNow.has(e.itemId));
      return {
        id: o.id, name: o.name, note: o.note,
        count: entries.length, missing, hasMissing: missing > 0, isWorn,
      };
    });
    // The picked outfit, shown like Dress (2026-11-12): its pieces and how it would read.
    if (!savedOutfits.some((o) => o.id === this.outfitSel)) this.outfitSel = (outfits.find((o) => o.isWorn) ?? outfits[0])?.id ?? null;
    for (const o of outfits) o.sel = o.id === this.outfitSel;
    const outfitView = (() => {
      const o = savedOutfits.find((x) => x.id === this.outfitSel);
      if (!o) return null;
      const SLOT_NAME = { top: "Top", jacket: "Jacket", bottoms: "Bottoms", footwear: "Footwear", jewelry: "Accessory", mirrorshades: "Mirrorshades", glasses: "Glasses", contactLenses: "Contacts", hats: "Hat" };
      const pieces = (o.items ?? []).map((e) => {
        const it = itemById.get(e.itemId);
        const state = !it ? "missing" : wornNow.has(e.itemId) ? "wearing" : "owned";
        return {
          id: it?.id ?? null, name: it?.name ?? e.name ?? "A missing piece", img: it?.img ?? "icons/svg/item-bag.svg",
          slot: SLOT_NAME[e.slot] ?? e.slot, state, stateLabel: state === "missing" ? "Missing" : state === "wearing" ? "Wearing" : "In your wardrobe",
          style: it ? formatStyleName(cpr.getClothingStyle?.(it) ?? it.system?.style ?? "") : "",
        };
      });
      let read = null;
      try {
        const { stagedBySlot } = outfitToStaged(o, realItems);
        const r = computeActorReads(this.actor, { config, items: buildStagedItems(realItems, stagedBySlot), sceneActors: room });
        const top = (r.archetypes ?? []).find((a) => !a.isUnaffiliated) ?? r.archetypes?.[0];
        read = {
          type: top?.label ?? null, style: r.styleRating?.total ?? null, grade: r.styleRating?.tier?.grade ?? null,
          worth: r.dripRating?.rating ?? null, mix: r.cohesion?.word ?? r.cohesion?.label ?? null, heat: r.heat?.level ?? null,
          whose: r.affiliation?.top?.label ?? null,
        };
      } catch (err) { console.warn("Night City: Style Over All | outfit preview failed:", err); }
      const missing = pieces.filter((p) => p.state === "missing").length;
      return { id: o.id, name: o.name, note: o.note, pieces, read, missing, isWorn: outfits.find((x) => x.id === o.id)?.isWorn, canWear: pieces.some((p) => p.state !== "missing") };
    })();

    // ── GM quick-dress templates (§14.5; GM only) ─────────────────────────────
    const isGM = !!game.user?.isGM;
    const templates = isGM
      ? getStyleTemplates().map((t) => ({ id: t.id, name: t.name, note: t.note, count: (t.items ?? []).length }))
      : [];

    // ── Uniform recognition (§21.2): does the PREVIEWED look read as a group? ──
    const allUniforms = getUniforms();
    const uniformHit = bestUniformMatch({
      uniforms: allUniforms,
      collected: reads.collected, cyberwareData: reads.cyberwareData, scMods: reads.scMods,
    });
    const uniformRead = uniformHit
      ? { name: uniformHit.uniform.name, grade: uniformHit.match.grade, value: uniformHit.match.value, isFull: uniformHit.match.grade === "full" }
      : null;
    const uniforms = isGM
      ? allUniforms.map((u) => ({
          id: u.id, name: u.name, note: u.note,
          count: (u.hard?.items ?? []).length,
          groupKey: u.group?.key ?? null,
          groupLabel: u.group?.key ? (config.factions?.FACTIONS?.[u.group.key]?.label || humanize(u.group.key)) : null,
        }))
      : [];

    // ── R3 (v22): what the chosen observer reads from the STAGED look, live as you dress ──────────
    const v22 = this._v22View({ config, realItems, room, baseline: this.isDirty });
    return {
      actorName: this.actor.name,
      actorImg: this.actor.img,
      isDirty: this.isDirty,
      v22,
      // §25.2 headline strip + the §24 lens.
      headline: composeHeadline({ vibes: reads.vibes, archetypes, heat }),
      outfits,
      outfitView,
      hasOutfits: outfits.length > 0,
      isGM,
      templates,
      hasTemplates: templates.length > 0,
      uniforms,
      hasUniforms: uniforms.length > 0,
      uniformRead,
      stagedCount: Object.keys(this.staged).length,
      focusSlot: this.focusSlot,
      focusLabel: this.focusSlot ? SLOT_LABELS[this.focusSlot] || this.focusSlot : null,
      closetSearch: this.closetSearch,
      style: {
        total: styleRating.total,
        tierName: styleRating.tier?.name ?? "—",
        tierGrade: styleRating.tier?.grade ?? "",
        gradeCls: (() => { const g = String(styleRating.tier?.grade ?? ""); return /^S/.test(g) ? "s" : g === "A" ? "a" : g === "B" ? "b" : g === "C" ? "c" : "d"; })(),
        tierIcon: styleRating.tier?.icon ?? "",
        delta: baseline && delta(styleRating.total, baseline.styleRating.total),
        breakdown,
        bonuses,
        roleAlign,
      },
      cohesion: {
        percent: cohesion.percent,
        label: cohesion.label,
        dominant: cohesion.dominantStyle && cohesion.dominantStyle !== "None" ? formatStyleName(cohesion.dominantStyle) : "None",
        delta: baseline && delta(cohesion.percent, baseline.cohesion.percent),
      },
      heat: {
        value: heat.value, level: heat.level, cls: HEAT_CLASS[heat.level] || "cold",
        delta: baseline && delta(heat.value, baseline.heat.value, { higherIsBetter: false }),
      },
      danger: {
        value: danger.value, tier: danger.tier, color: danger.color,
        delta: baseline && delta(danger.value, baseline.danger.value, { higherIsBetter: false }),
      },
      drip: dripRating.rating,
      totalCost: collected.totalCost,
      archetypes: topArchetypes,
      chromeProfile: { label: CHROME_LABELS[chromeProfile.category] || chromeProfile.category, count: chromeProfile.count },
      chrome: {
        totalCount: cyberwareData.totalCount,
        chromePercent: cyberwareData.chromePercent,
        humanityPercent: cyberwareData.humanityPercent,
        items: chromeItems,
      },
      slots,
      closet,
      closetEmpty: closet.length === 0,
    };
  }

  // ── R3 (v22) view model ─────────────────────────────────────────────────────

  /** Readouts, zone rail, the open zone's layer stack, its closet, and pass-as — all from the staged look. */
  _v22View({ config, realItems, room, baseline }) {
    const stagedItems = buildStagedItems(realItems, this.staged);
    const obs = computeActorReads(this.actor, { sceneActors: room, config, items: stagedItems, view: "observed" });
    const observer = resolveObserver(this.observerSel, config, { actors: room });
    const lens = applyObserverLens({ reads: obs, observer, config });
    let tags = {};
    try { tags = activeSceneStyle(); } catch { tags = {}; }
    const fit = computeFit(obs, { districtKey: tags.district ?? null, gateKey: tags.gate ?? null, observer, config });
    const disguise = this.passAs ? computeDisguiseRoll(obs, { factionKey: this.passAs, config }) : null;
    const sum = buildStyleSummary({
      reads: obs, lens, observer, fit, disguise,
      context: sceneContext({ districtKey: tags.district ?? null, gateKey: tags.gate ?? null }, config),
      archetypeDefs: config.factions?.FACTION_ARCHETYPES ?? {},
    });

    // What the committed outfit read as, to show "was …" while previewing changes.
    let was = null;
    if (baseline) {
      const b = computeActorReads(this.actor, { sceneActors: room, config, view: "observed" });
      const bl = applyObserverLens({ reads: b, observer, config });
      const bs = buildStyleSummary({ reads: b, lens: bl, observer, fit: computeFit(b, { districtKey: tags.district ?? null, gateKey: tags.gate ?? null, observer, config }) });
      was = {
        readAs: bs.readAs.label !== sum.readAs.label ? bs.readAs.label : null,
        fit: bs.fit?.verdict !== sum.fit?.verdict ? bs.fit?.label : null,
        spot: bs.spot?.dv !== sum.spot?.dv ? bs.spot?.dv : null,
        threat: bs.threat?.band !== sum.threat?.band ? bs.threat?.band : null,
      };
    }

    // Why they read you that way: the outermost pieces that actually show.
    const vis = obs.visibility?.items ?? [];
    const showing = vis.filter((w) => (w.visibility ?? 1) >= 0.5 && w.regions?.length)
      .sort((a, b) => (b.layer ?? 0) - (a.layer ?? 0));
    const why = !lens.reveal?.anything
      ? "Your composure gives them nothing to go on."
      : showing.length ? `From your ${showing.slice(0, 2).map((w) => w.name).join(" and ")}` : "From what little shows";
    // A5: the new type read gives its reasons; the affiliation read its faction line and a turf warning.
    const typeReasons = lens.reveal?.anything ? (obs.archetypes?.[0]?.reasons ?? []) : [];
    const aff = lens.reveal?.anything ? affiliationView(obs.affiliation) : null;
    const affWarn = lens.reveal?.anything ? rivalColoursWarning(obs.affiliation, tags.district ? config.districts?.[tags.district] : null, config.factions?.FACTIONS ?? {}) : null;

    const FIT_TEXT = {
      fits: { cls: "ok", word: "FITS", line: `+${sum.fit?.plus ?? 1} to Persuasion, Bribery, Trading, Conversation` },
      even: { cls: "even", word: "EVEN", line: "No bonus, no trouble" },
      out: { cls: "out", word: "STANDS OUT", line: sum.fit?.reason ?? "The GM may raise the DV" },
    };
    const fitV = FIT_TEXT[sum.fit?.verdict ?? "even"];
    const concealed = obs.red?.conceal;

    // Zones: the worn stack grouped by body zone, outer first.
    const itemById = new Map(realItems.map((i) => [i.id, i]));
    const visById = new Map(vis.map((w) => [w.id, w]));
    const wornClothing = vis.filter((w) => itemById.get(w.id)?.type === cpr.ITEM_TYPE.CLOTHING);
    const byZone = new Map(BODY_ZONES.map((z) => [z.key, []]));
    for (const w of wornClothing) byZone.get(zoneOf(w.regions))?.push(w);
    for (const list of byZone.values()) list.sort((a, b) => (b.layer ?? 0) - (a.layer ?? 0));
    if (!byZone.has(this.zone)) this.zone = "torso";

    const status = (w) => ((w.visibility ?? 1) >= 0.99 ? "shows" : (w.visibility ?? 1) <= 0 ? "covered" : "partly");
    const STATUS_STAMP = { shows: VERDICTS.shows, partly: VERDICTS.partly, covered: VERDICTS.covered };
    const COV_N = { none: 0, partial: 1, major: 2, full: 3 };
    const rail = BODY_ZONES.map((z) => {
      const list = byZone.get(z.key) ?? [];
      const top = list.find((w) => status(w) !== "covered") ?? list[0];
      return { key: z.key, label: z.label, icon: z.icon, svg: zoneFigure(z.key), count: list.length, top: top?.name ?? "nothing", on: z.key === this.zone };
    }).filter((z) => z.key !== "other" || z.count);

    const zoneList = byZone.get(this.zone) ?? [];
    const stack = zoneList.map((w, i) => {
      const item = itemById.get(w.id);
      const slot = cpr.getClothingSlot(item);
      const st = status(w);
      const toggleTo = WEAR_MODE_TOGGLE[w.wearMode] ?? null;
      return {
        id: w.id, name: w.name, img: w.img || "icons/svg/item-bag.svg", slot, slotLabel: w.scSlot ? humanize(w.scSlot) : (SLOT_LABELS[slot] || slot),
        layerWord: zoneList.length < 2 ? "" : i === 0 ? "OUTER" : i === zoneList.length - 1 ? "BASE" : "LAYER",
        pips: [0, 1, 2].map((k) => ({ on: k < (COV_N[w.coverage] ?? 0) })),
        coverage: w.coverage,
        status: st, stamp: { ...STATUS_STAMP[st], sm: true },
        coveredBy: w.coveredBy?.join(", ") || null,
        wear: toggleTo ? { mode: w.wearMode, next: toggleTo, label: humanize(w.wearMode).toUpperCase() } : null,
        staged: item ? stagingKey(item) in this.staged : false,
        chip: item ? headlineChip(item, config.factions) : null,
        defaulted: (w.defaulted ?? []).length > 0,
        bloodied: item ? dualReadStyleData(item).styleData?.condition === "bloodied" : false,
        layer: w.layer ?? 0,
      };
    });
    // 2026-11-25 Over / Under: between two neighbouring layers (not a base layer), wear the lower one over the upper.
    const short = (n) => String(n ?? "").split(" ").slice(0, 2).join(" ");
    for (let i = 1; i < stack.length; i++) if (stack[i].layer > 0 && stack[i - 1].layer > 0) stack[i].swap = { a: stack[i].id, b: stack[i - 1].id, label: `${short(stack[i].name)} over ${short(stack[i - 1].name)}` };

    const occupied = new Set(wornClothing.map((w) => w.id));
    const T = getTunables().slots ?? {};
    const closet = realItems
      .filter((i) => i.type === cpr.ITEM_TYPE.CLOTHING && !occupied.has(i.id))
      .map((i) => {
        const sd = withSlotDefaults(getStyleData(i) ?? {}, { name: i.name, cprType: cpr.getClothingSlot(i) }, T);
        const regions = sd.regions?.length ? sd.regions : sd.region ? [sd.region] : [];
        return { i, zone: zoneOf(regions) };
      })
      .filter((x) => x.zone === this.zone)
      .map(({ i }) => ({
        id: i.id, name: i.name, nameLower: i.name.toLowerCase(), img: i.img || "icons/svg/item-bag.svg",
        slotLabel: SLOT_LABELS[cpr.getClothingSlot(i)] || cpr.getClothingSlot(i),
        styleLabel: cpr.getClothingStyle(i) ? formatStyleName(cpr.getClothingStyle(i)) : null,
        cost: cpr.getPrice(i),
        chip: headlineChip(i, config.factions),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const ZONE_HOW = {
      torso: "Outer layers are what people read. Close a jacket or coat to cover what's under it, and anything hidden on you.",
      face: "Masks, respirators and a raised hood hide your face. Mirrorshades alone don't.",
      head: "Hats and hoods frame the read. Helmets read as armour.",
      arms: "Gloves hide cyberhands; bare arms show your chrome.",
      waist: "A belt or holster here shows unless something covers it.",
      neck: "Chains, chokers and scarves. A high collar can cover them.",
      legs: "Trousers and skirts. A long coat can cover them.",
      feet: "Boots and shoes. Nothing covers them, so people notice.",
    };

    // Pass as: factions grouped by family, for the select.
    const archetypes = config.factions?.FACTION_ARCHETYPES ?? {};
    const passOptions = Object.entries(config.factions?.FACTIONS ?? {})
      .map(([k, fct]) => ({ value: k, label: fct.label || k, group: humanize(archetypes[fct.archetype]?.parent ?? "other"), selected: k === this.passAs }))
      .sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label));

    return {
      observer: (() => {
        const all = observerOptions(config, { actors: room, selfId: actorKey(this.actor) });
        const factions = config.factions?.FACTIONS ?? {};
        const isFaction = this.observerSel.startsWith("faction:");
        return {
        label: observer.label, kind: observer.kind,
        chips: all.filter((o) => !o.value.startsWith("faction:")).map((o) => ({ ...o, short: o.value === "street" ? "The street" : o.label, on: o.value === this.observerSel })),
        factionOptions: [{ value: "", label: "A faction…", group: "", selected: !isFaction },
          ...all.filter((o) => o.value.startsWith("faction:")).map((o) => ({
            ...o, selected: o.value === this.observerSel,
            swatch: (factions[o.value.slice(8)]?.palette ?? []).slice(0, 3).join(","),
          }))],
        factionOn: isFaction,
        readsWord: observer.kind === "street" ? "THE STREET READS" : `${String(observer.label).toUpperCase()} READS`,
        tierWord: { failed: "no read", minimal: "a passing glance", partial: "a good look", full: "a studied look" }[lens.tier],
        };
      })(),
      readAs: { label: sum.readAs.label, why: typeReasons.length ? typeReasons.slice(0, 2).join(" · ") : why, reasons: typeReasons.join(" · "), confidence: sum.readAs.confidence, vibe: sum.vibeLine, aff },
      affWarn,
      fit: { ...fitV, where: [sum.context.district?.name, sum.context.venue?.name].filter(Boolean).join(" · ") || null },
      // R4: the place you're in, from content packs (security code, street rules, the venue's door).
      place: sum.context.district || sum.context.venue
        ? {
            district: sum.context.district?.name ?? null,
            code: sum.context.district?.securityCode,
            rules: sum.context.district?.streetRules ?? [],
            venue: sum.context.venue?.name ?? null,
            door: sum.context.venue?.notes ?? null,
          }
        : null,
      spot: { dv: sum.spot?.dv, band: sum.spot?.band, prints: concealed?.status === "prints" || concealed?.status === "exposed" },
      threat: { band: sum.threat?.band, plus: sum.threat?.plus, facedown: sum.threat?.facedownBase },
      face: sum.face,
      recognised: sum.recognised,
      drip: sum.drip,
      was,
      rail,
      care: { open: careOpen(), why: careClosedReason() },
      noClothes: !realItems.some((i) => i.type === cpr.ITEM_TYPE.CLOTHING), // a bare character: say where clothes come from
      zone: { key: this.zone, label: BODY_ZONES.find((z) => z.key === this.zone)?.label, count: stack.length, how: ZONE_HOW[this.zone] ?? "What you wear here, and what it says." },
      stack,
      conceal: ["torso", "waist"].includes(this.zone) && concealed?.items?.length
        ? {
            status: concealed.status, label: concealed.label, blurb: concealed.blurb,
            items: concealed.items.map((x) => x.name).join(", "),
            close: concealed.openCovers?.[0] ?? null, // "Close the blazer": flips that layer to closed
          }
        : null,
      closet,
      tab: this.tab === "gm" && !game.user?.isGM ? "dress" : (this.tab || "dress"),
      full: this._fullRead({ obs, fit, config }),
      pass: {
        options: passOptions,
        active: !!disguise,
        roll: disguise ? {
          as: disguise.asLabel, total: disguise.total, complement: disguise.complement, fullSet: disguise.fullSet, observer: disguise.observer,
          base: disguise.actingBase,
          costumeTotal: disguise.costumeTotal, look: disguise.look ? { label: disguise.look.word, mod: disguise.look.mod, plus: disguise.look.mod > 0, minus: disguise.look.mod < 0, confidence: disguise.look.confidence, need: disguise.look.need.map(humanize).join(", "), remove: disguise.look.remove.map(humanize).join(", ") } : null,
          holdPct: Math.round((disguise.odds?.worst ?? 0) * 100),
          seenPct: 100 - Math.round((disguise.odds?.worst ?? 0) * 100),
          observerLabel: observer.kind === "street" ? "The street" : observer.label,
        } : null,
      },
    };
  }

  /** The full read: every number the Wardrobe shows, with the parts it's made of (2026-11-12). */
  _fullRead({ obs, fit, config }) {
    const PART = { style: "Style mix", garments: "Telling pieces", chrome: "Chrome", cost: "Cost", kit: "Kit (armour, weapons)", role: "Role", register: "Dress register" };
    const archDefs = config.factions?.FACTION_ARCHETYPES ?? {};
    const factions = config.factions?.FACTIONS ?? {};
    const all = obs.archetypes ?? [];
    const types = all.filter((a) => !a.isUnaffiliated).slice(0, 3);
    const tip = (() => {
      const [t1, t2] = types;
      if (!t1 || !t2) return null;
      if (!t1.parts?.length || !t2.parts?.length) return `Runner-up: ${t2.label}, ${t1.confidence - t2.confidence} behind.`;
      const closer = t2.parts.filter((p) => p.score - (t1.parts.find((q) => q.name === p.name)?.score ?? 0) >= 0.15).map((p) => (PART[p.name] ?? p.name).toLowerCase());
      return closer.length ? `${t2.label} is ${t1.confidence - t2.confidence} behind and closer on ${closer.join(", ")}: lean into those and it takes over.` : `Runner-up: ${t2.label}, ${t1.confidence - t2.confidence} behind.`;
    })();
    const fx = (obs.affiliation?.entries ?? []).filter((e) => e.read || e.offType || e.hint || e.signs.length >= 2).slice(0, 6).map((e) => {
      const f = factions[e.key] ?? {};
      const s = f.signature ?? {};
      const has = new Set(e.signs.filter((x) => !x.weak).map((x) => x.kind));
      const example = [s.motifs?.[0] && `"${s.motifs[0]}" on your gear`, s.pieces?.[0] && (s.pieces[0].note || `their ${s.pieces[0].garment}`)].filter(Boolean).join(" or ");
      const missing = e.read ? null
        : e.offType ? `the look of their people (${humanize(archDefs[f.archetype]?.parent ?? "their type")})`
        : !has.has("colours") ? "their colours on two or more visible pieces"
        : `one more sign${example ? `, like ${example}` : ""}`;
      return {
        description: f.description ?? "", identifiers: f.identifiers ?? "",
        label: e.label, cls: e.read ? "read" : e.offType ? "off" : e.hint ? "hint" : "",
        state: e.read ? "Reads as them" : e.offType ? "Wearing their signs" : e.hint ? "Might be with them" : "Some of their signs",
        signs: e.signs.map((x) => x.detail + (x.weak ? " (not enough on its own)" : "")), missing, palette: (f.palette ?? []).slice(0, 3),
      };
    });
    // What each section means, in a line (2026-11-12).
    const HINT = {
      "Fit here": "How well this look suits where you are and who's around.",
      Spotted: "How much the look draws eyes: how easily people notice you.",
      Threat: "How dangerous you look to someone sizing you up.",
      Recognised: "How likely people here know who you are.",
      Style: "Your overall style score and its grade.",
      Drip: "What everything you're wearing adds up to.",
      Concealment: "How well you hide what you're carrying.",
      Tone: "The feel of the look. Doors and streets have tastes: some tones get noticed, some fit right in.",
      "Dress register": "How dressed up you are, from Intimate to Ceremonial. Doors, districts and disguises expect a level.",
    };
    const REG = ["Intimate", "Casual", "Street", "Formal", "Ceremonial"];
    // Tone: what each piece adds (guessed), then what the GM or a brand set on purpose.
    const v = obs.vibes;
    const setTones = Object.entries(obs.scMods?.vibe ?? {}).filter(([, n]) => n);
    // One row per tone (strongest first): its total, then the pieces that give it.
    const byTone = new Map();
    const addTone = (tag, item, pts) => {
      const e = byTone.get(tag) ?? { tag, total: 0, from: new Map() };
      e.total += pts;
      e.from.set(item, (e.from.get(item) ?? 0) + pts);
      byTone.set(tag, e);
    };
    for (const s of v?.guessed ?? []) addTone(s.tag, s.item, s.pts);
    for (const [t, n] of setTones) addTone(t, "set on purpose (GM or brand)", n);
    const r1 = (n) => Math.round(n * 10) / 10;
    const toneX = v ? {
      label: v.descriptor ? v.descriptor.replace(/^./, (c) => c.toUpperCase()) : v.label,
      blurb: v.leading?.length
        ? `Leads with ${v.leading.join(" and ")}: the tones doors and streets react to.`
        : v.descriptor ? "No tone strong enough to lead yet." : v.blurb,
      components: [...byTone.values()].sort((x, y) => (v.value?.[y.tag] ?? y.total) - (v.value?.[x.tag] ?? x.total)).map((e) => ({
        term: e.tag.replace(/^./, (c) => c.toUpperCase()),
        source: [...e.from.entries()].sort((x, y) => y[1] - x[1]).map(([item, n]) => `${item} ${r1(n)}`).join(" · "),
        value: r1(v.value?.[e.tag] ?? e.total),
      })),
    } : null;
    const f = obs.formality;
    const regX = f ? { label: f.labelKey, blurb: f.blurb, components: f.components ?? [] } : null;
    const ex = (title, icon, x) => x ? {
      title, icon, hint: HINT[title] ?? "", label: x.label || (x.value != null && typeof x.value !== "object" ? String(x.value) : ""), blurb: x.blurb ?? "",
      comps: (x.components ?? []).slice(0, 10).map((c) => title === "Dress register" ? {
        // The register is a level, not a plus or minus: its name in its own colour.
        term: String(c.term ?? "").replace(/ · [A-Za-z]+$/, ""), source: c.source ?? "", value: REG[c.value] ?? c.value, cls: `reg reg-${c.value}`,
      } : {
        term: c.term ?? c.label ?? "", source: c.source ?? c.note ?? "",
        value: typeof c.value === "number" ? (c.value > 0 && title !== "Drip" ? `+${c.value}` : c.value < 0 ? `−${Math.abs(c.value)}` : String(c.value)) : c.value,
        cls: typeof c.value !== "number" ? "txt" : title === "Drip" ? "val" : title === "Tone" ? "tone" : c.value > 0 ? "pos" : c.value < 0 ? "neg" : "zero",
      }),
    } : null;
    return {
      classic: readModel() !== "affiliation",
      unaffiliated: all[0]?.isUnaffiliated ? (all[0].reasons?.[0] ?? null) : null,
      types: types.map((a, i) => ({
        label: a.label, confidence: a.confidence, top: i === 0, lvl: a.confidence >= 60 ? "hi" : a.confidence >= 40 ? "mid" : "lo",
        family: humanize(a.parent ?? archDefs[a.key]?.parent ?? ""), description: a.description ?? archDefs[a.key]?.description ?? "",
        parts: (a.parts ?? []).map((p) => { const pct = Math.round(p.score * 100); return { name: PART[p.name] ?? p.name, pct, lvl: pct >= 70 ? "hi" : pct >= 40 ? "mid" : "lo", why: p.why }; }),
      })),
      // The one-line summary at the top: what you read as, whose, and how you fit here.
      summary: {
        type: types[0]?.label ?? null, confidence: types[0]?.confidence ?? null,
        whose: fx.find((f) => f.cls === "read")?.label ?? null, whoseState: fx[0]?.state ?? null, whoseLabel: fx[0]?.label ?? null,
        fit: fit?.label || null,
      },
      tip,
      factions: fx,
      explain: [
        ex("Fit here", "fa-scale-balanced", fit), ex("Spotted", "fa-eye", obs.red?.spot), ex("Threat", "fa-hand-fist", obs.red?.threat),
        ex("Recognised", "fa-user-check", obs.red?.recognised), ex("Style", "fa-star", obs.styleRating), ex("Drip", "fa-coins", obs.red?.drip),
        ex("Concealment", "fa-user-ninja", obs.red?.conceal), ex("Tone", "fa-masks-theater", toneX), ex("Dress register", "fa-user-tie", regX),
      ].filter(Boolean),
    };
  }

  /** Roll the Acting check for the current Pass as (what you're wearing now, staged or not) and post it. */
  async _rollDisguise() {
    if (!this.passAs) return;
    const config = getEngineConfig();
    const items = buildStagedItems(cpr.getItems(this.actor), this.staged);
    const reads = computeActorReads(this.actor, { config, items, view: "observed" });
    await postDisguiseRoll({ actor: this.actor, roll: computeDisguiseRoll(reads, { factionKey: this.passAs, config }) });
  }

  _setZone(zone) {
    this.zone = zone;
    this.render(false);
  }

  /** Take a worn piece off (stage its CPR slot empty). */
  _takeOff(itemId) {
    const item = this.actor.items?.get?.(itemId);
    if (!item) return;
    this.staged[stagingKey(item)] = null; // its body slot (or its own key, for stackable pieces)
    this.render(false);
  }

  // ── staging actions ──────────────────────────────────────────────────────────

  _stage(itemId) {
    const item = this.actor.items?.get?.(itemId);
    if (!item || item.type !== cpr.ITEM_TYPE.CLOTHING) return;
    // Stages into its body slot (a hoodie no longer knocks off the tee under it); stackable pieces add on.
    this.staged[stagingKey(item)] = itemId;
    this.render(false);
  }

  _clearSlot(slot) {
    this.staged[slot] = null; // stage the slot EMPTY (≠ untouched)
    this.render(false);
  }

  _focus(slot) {
    this.focusSlot = this.focusSlot === slot ? null : slot;
    this.render(false);
  }

  _revert() {
    this.staged = {};
    this.render(false);
  }

  /**
   * §27.6 live toggle — zip the coat, raise the hood. This is item STATE, not
   * an outfit change, so it writes immediately (no staging): the read shifts
   * for everyone, mid-scene. Goes through updateStyleData (THE styleData write).
   */
  async _toggleWear(itemId, next) {
    const item = this.actor.items?.get?.(itemId);
    if (!item || !next) return;
    await patchStyleData(item, { wearMode: next });
    this.render(false);
  }

  async _apply() {
    const updates = buildCommitUpdates(cpr.getItems(this.actor), this.staged);
    if (updates.length) {
      await this.actor.updateEmbeddedDocuments("Item", updates);
      fireApiHook(API_HOOKS.OUTFIT_APPLIED, { actor: this.actor, changed: updates.length });
    }
    this.staged = {};
    this.render(false);
  }

  // ── outfit presets (§7.4) ────────────────────────────────────────────────────

  /** Save the STAGED view as a preset — what you're previewing is what you save. */
  async _saveOutfit() {
    const items = snapshotOutfit(buildStagedItems(cpr.getItems(this.actor), this.staged));
    if (!items.length) {
      ui.notifications?.warn("Nothing equipped to save — stage or wear an outfit first.");
      return;
    }
    const name = await this._promptName("Save outfit", `Outfit ${getOutfits(this.actor).length + 1}`);
    if (!name) return;
    const preset = makePreset({ id: foundry.utils.randomID(), name, items });
    await setOutfits(this.actor, addOutfit(getOutfits(this.actor), preset));
    this.render(false);
  }

  /** Stage a preset (complete look — zero writes; Apply commits it). */
  _tryOnOutfit(id) {
    const preset = getOutfits(this.actor).find((o) => o.id === id);
    if (!preset) return;
    const { stagedBySlot, missing } = outfitToStaged(preset, cpr.getItems(this.actor));
    if (missing.length) {
      ui.notifications?.warn(
        `"${preset.name}": ${missing.length} piece(s) no longer in the wardrobe — ${missing.map((m) => m.name || m.itemId).join(", ")}.`
      );
    }
    this.staged = stagedBySlot;
    this.render(false);
  }

  /** Pick an outfit to look at (no staging). */
  _selectOutfit(id) { this.outfitSel = id; this.render(false); }

  /** Try it on, then Apply straight away. */
  async _wearOutfit(id) {
    this._tryOnOutfit(id);
    await this._apply();
  }

  /** The outfit becomes what you're wearing now (the staged view). */
  async _updateOutfit(id) {
    const preset = getOutfits(this.actor).find((o) => o.id === id);
    if (!preset) return;
    const items = snapshotOutfit(buildStagedItems(cpr.getItems(this.actor), this.staged));
    if (!items.length) { ui.notifications?.warn("You're not wearing anything to save into it."); return; }
    const ok = await Dialog.confirm({ options: NCSOA_DIALOG, title: "Update outfit?", content: `<p>Make <strong>${esc(preset.name)}</strong> what you're wearing now (${items.length} piece${items.length === 1 ? "" : "s"})?</p>` });
    if (!ok) return;
    await setOutfits(this.actor, updateOutfitItems(getOutfits(this.actor), id, items));
    this.render(false);
  }

  /** A copy to use as a template. */
  async _duplicateOutfit(id) {
    const preset = getOutfits(this.actor).find((o) => o.id === id);
    if (!preset) return;
    const name = await this._promptName("Duplicate outfit", `${preset.name} (copy)`);
    if (!name) return;
    const newId = foundry.utils.randomID();
    await setOutfits(this.actor, duplicateOutfit(getOutfits(this.actor), id, newId, name));
    this.outfitSel = newId;
    this.render(false);
  }

  async _renameOutfit(id) {
    const preset = getOutfits(this.actor).find((o) => o.id === id);
    if (!preset) return;
    const name = await this._promptName("Rename outfit", preset.name);
    if (!name || name === preset.name) return;
    await setOutfits(this.actor, renameOutfit(getOutfits(this.actor), id, name));
    this.render(false);
  }

  async _deleteOutfit(id) {
    const preset = getOutfits(this.actor).find((o) => o.id === id);
    if (!preset) return;
    const ok = await Dialog.confirm({
      options: NCSOA_DIALOG,
      title: "Delete outfit?",
      content: `<p>Delete the saved outfit <strong>${esc(preset.name)}</strong>? The clothes stay in the wardrobe.</p>`,
    });
    if (!ok) return;
    await setOutfits(this.actor, removeOutfit(getOutfits(this.actor), id));
    this.render(false);
  }

  // ── GM quick-dress templates (§14.5) ─────────────────────────────────────────

  /** Save the STAGED look as a world template any NPC can be dressed in. */
  async _saveTemplate() {
    if (!game.user?.isGM) return;
    const realItems = cpr.getItems(this.actor);
    const entries = snapshotTemplateEntries(buildStagedItems(realItems, this.staged), realItems);
    if (!entries.length) {
      ui.notifications?.warn("Nothing equipped to save — stage or wear an outfit first.");
      return;
    }
    const name = await this._promptName("Save as quick-dress template", `${this.actor.name} look`);
    if (!name) return;
    await setStyleTemplates([
      ...getStyleTemplates(),
      { id: foundry.utils.randomID(), name, note: "", items: entries },
    ]);
    this.render(false);
  }

  /** One-click §14.5: import + equip the template's look onto THIS actor. */
  async _applyTemplate(id) {
    if (!game.user?.isGM) return;
    const template = getStyleTemplates().find((t) => t.id === id);
    if (!template) return;
    const ok = await Dialog.confirm({
      options: NCSOA_DIALOG,
      title: "Quick-dress?",
      content: `<p>Dress <strong>${esc(this.actor.name)}</strong> as <strong>${esc(template.name)}</strong>? ` +
        `Pieces they don't own are imported; the current outfit comes off. This writes immediately.</p>`,
    });
    if (!ok) return;
    const plan = await applyQuickDress(this.actor, template);
    const bits = [];
    if (plan.importItems.length) bits.push(`${plan.importItems.length} imported`);
    if (plan.reuse.length) bits.push(`${plan.reuse.length} reused`);
    if (plan.missing.length) bits.push(`${plan.missing.length} MISSING (${plan.missing.map((m) => m.name).join(", ")})`);
    const notify = plan.missing.length ? "warn" : "info";
    ui.notifications?.[notify](`${this.actor.name} dressed as "${template.name}" — ${bits.join(", ") || "no changes"}.`);
    this.staged = {};
    this.render(false);
  }

  async _deleteTemplate(id) {
    if (!game.user?.isGM) return;
    const template = getStyleTemplates().find((t) => t.id === id);
    if (!template) return;
    const ok = await Dialog.confirm({
      options: NCSOA_DIALOG,
      title: "Delete template?",
      content: `<p>Delete the quick-dress template <strong>${esc(template.name)}</strong> for the whole world?</p>`,
    });
    if (!ok) return;
    await setStyleTemplates(getStyleTemplates().filter((t) => t.id !== id));
    this.render(false);
  }

  // ── uniforms (§21.2) ─────────────────────────────────────────────────────────

  /** Author by example: capture the STAGED look as a uniform (hard kit + derived
   *  soft signature), optionally bound to a faction (recognition + disguise hooks). */
  async _saveUniform() {
    if (!game.user?.isGM) return;
    const realItems = cpr.getItems(this.actor);
    const stagedItems = buildStagedItems(realItems, this.staged);
    if (!snapshotOutfit(stagedItems).length) {
      ui.notifications?.warn("Nothing equipped to save — stage or wear the model look first.");
      return;
    }
    const factions = getEngineConfig().factions?.FACTIONS ?? {};
    const options = Object.entries(factions)
      .map(([key, f]) => `<option value="${key}">${esc(f.label || key)}</option>`)
      .join("");
    const picked = await Dialog.prompt({
      options: NCSOA_DIALOG,
      title: "Save as uniform",
      content:
        `<p><label>Name</label><input type="text" name="ncsoa-uni-name" value="${esc(this.actor.name)} uniform" style="width:100%" /></p>` +
        `<p><label>Group (recognition + disguise hooks)</label><select name="ncsoa-uni-group" style="width:100%">` +
        `<option value="">— none / crew only —</option>${options}</select></p>` +
        `<p class="notes">The soft signature (style lean · chrome · gear signals) is derived from the previewed look.</p>`,
      label: "Save uniform",
      callback: (html) => ({
        name: html.find("[name='ncsoa-uni-name']").val()?.trim() || null,
        groupKey: html.find("[name='ncsoa-uni-group']").val() || null,
      }),
      rejectClose: false,
    });
    if (!picked?.name) return;
    const reads = computeActorReads(this.actor, { config: getEngineConfig(), items: stagedItems });
    const uniform = buildUniformFromReads({
      id: foundry.utils.randomID(),
      name: picked.name,
      group: picked.groupKey ? { type: "faction", key: picked.groupKey } : null,
      stagedItems, realItems, reads,
    });
    await setUniforms([...getUniforms(), uniform]);
    this.render(false);
  }

  /** One-click "wear the uniform" — the hard kit via the §14.5 machinery. */
  async _wearUniform(id) {
    if (!game.user?.isGM) return;
    const uniform = getUniforms().find((u) => u.id === id);
    if (!uniform) return;
    const ok = await Dialog.confirm({
      options: NCSOA_DIALOG,
      title: "Wear uniform?",
      content: `<p>Dress <strong>${esc(this.actor.name)}</strong> in <strong>${esc(uniform.name)}</strong>? ` +
        `Pieces they don't own are imported; the current outfit comes off. This writes immediately.</p>`,
    });
    if (!ok) return;
    const plan = await wearUniform(this.actor, uniform);
    const notify = plan.missing.length ? "warn" : "info";
    ui.notifications?.[notify](
      `${this.actor.name} in "${uniform.name}" — ${plan.importItems.length} imported, ${plan.reuse.length} reused` +
      (plan.missing.length ? `, ${plan.missing.length} MISSING (${plan.missing.map((m) => m.name).join(", ")})` : "") + "."
    );
    this.staged = {};
    this.render(false);
  }

  async _deleteUniform(id) {
    if (!game.user?.isGM) return;
    const uniform = getUniforms().find((u) => u.id === id);
    if (!uniform) return;
    const ok = await Dialog.confirm({
      options: NCSOA_DIALOG,
      title: "Delete uniform?",
      content: `<p>Delete <strong>${esc(uniform.name)}</strong> for the whole world? Recognition and disguise hooks for it stop.</p>`,
    });
    if (!ok) return;
    await setUniforms(getUniforms().filter((u) => u.id !== id));
    this.render(false);
  }

  _promptName(title, initial) {
    return Dialog.prompt({
      options: NCSOA_DIALOG,
      title,
      content: `<p><input type="text" name="ncsoa-outfit-name" value="${esc(initial ?? "")}" style="width:100%" /></p>`,
      label: "Save",
      callback: (html) => html.find("[name='ncsoa-outfit-name']").val()?.trim() || null,
      rejectClose: false,
    });
  }

  // ── listeners ────────────────────────────────────────────────────────────────

  /**
   * §9.1 inline recolor — patch icon imgs after render (zero persistence; the
   * service caches per img+colorway so re-renders are cheap). Inline display
   * needs no opt-in; the recolorIcon flag gates BAKING only.
   */
  _applyRecoloredIcons(html) {
    // R3 / plan §13: generic CPR icons become coloured garment icons (unless the GM turned them off).
    let garments = true;
    try { garments = game.settings.get(MODULE_ID, SETTINGS.GARMENT_ICONS); } catch { garments = true; }
    const factions = getEngineConfig().factions?.FACTIONS ?? {};
    for (const el of html.find("img[data-recolor]")) {
      const item = this.actor.items?.get?.(el.dataset.recolor);
      if (!item) continue;
      const resolve = garments && item.type === cpr.ITEM_TYPE.CLOTHING ? garmentIconFor(item, { factions }) : iconFor(item, { always: true });
      resolve.then(({ src, filter }) => {
        if (src && src !== el.getAttribute("src")) el.src = src;
        if (filter) el.style.filter = filter;
      });
    }
  }

  activateListeners(html) {
    bindFolds(this, html); // R3: folds keep their state across live refreshes
    // Tabs switch in place (no re-render) and remember the choice per user.
    html.find("[data-wtab-btn]").on("click", (e) => {
      const k = e.currentTarget.dataset.wtabBtn;
      this.tab = k;
      try { globalThis.localStorage?.setItem(`ncsoa.wardrobe.tab.${game.user?.id}`, k); } catch { /* private window */ }
      html.find("[data-wtab-btn]").removeClass("on");
      e.currentTarget.classList.add("on");
      html.find(".soa-wtab-panel").each((_, el) => { el.hidden = el.dataset.wtab !== k; });
    });
    enhancePickers(html); // design pass 2: searchable pickers for long lists
    html.find("[data-action='seen-by']").on("click", (e) => { this.observerSel = e.currentTarget.dataset.value; this.lens = "observed"; this.render(false); });
    super.activateListeners(html);
    this._applyRecoloredIcons(html);
    html.find("[data-action='refresh']").on("click", () => this.render(false));
    // §16.4 — post the fit pic (the COMMITTED outfit; Apply first to share a staged look).
    html.find("[data-action='share-lookbook']").on("click", () => postLookbook(this.actor));
    // §19.2 — the glossary, in a dialog (the Wardrobe has no tab bar).
    html.find("[data-action='help']").on("click", () => openGlossaryDialog());
    html.find("[data-action='focus-slot']").on("click", (e) => this._focus(e.currentTarget.dataset.slot));
    html.find("[data-action='clear-slot']").on("click", (e) => {
      e.stopPropagation(); // don't also toggle slot focus
      this._clearSlot(e.currentTarget.dataset.slot);
    });
    html.find("[data-action='stage']").on("click", (e) => this._stage(e.currentTarget.dataset.item));
    // R3 (v22)
    html.find("[data-action='zone']").on("click", (e) => this._setZone(e.currentTarget.dataset.zone));
    html.find("[data-action='take-off']").on("click", (e) => this._takeOff(e.currentTarget.dataset.item));
    // Wash the blood out (2026-11-12): back to what it was before, or worn.
    html.find("[data-action='wash']").on("click", async (e) => {
      const item = this.actor.items?.get?.(e.currentTarget.dataset.item);
      if (!item) return;
      if (!careOpen()) { ui.notifications?.warn(careClosedReason()); return; }
      const sd = dualReadStyleData(item).styleData ?? {};
      await patchStyleData(item, { condition: sd.conditionBeforeBlood || "worn", conditionBeforeBlood: null });
      ui.notifications?.info(`${item.name}: washed.`);
      this.render(false);
    });
    html.find("[data-control='pass-as']").on("change", (e) => { this.passAs = e.currentTarget.value; this.render(false); });
    html.find("[data-action='roll-disguise']").on("click", () => this._rollDisguise());
    html.find("[data-action='toggle-wear']").on("click", (e) => {
      e.stopPropagation(); // inside a slot cell — don't also toggle focus
      this._toggleWear(e.currentTarget.dataset.item, e.currentTarget.dataset.next);
    });
    html.find("[data-action='lens']").on("click", (e) => {
      this.lens = e.currentTarget.dataset.lens === "observed" ? "observed" : "self";
      this.render(false);
    });
    html.find("[data-control='observer']").on("change", (e) => {
      this.observerSel = e.currentTarget.value;
      this.lens = "observed";
      this.render(false);
    });
    html.find("[data-action='apply']").on("click", () => this._apply());
    html.find("[data-action='revert']").on("click", () => this._revert());
    html.find("[data-action='save-outfit']").on("click", () => this._saveOutfit());
    html.find("[data-action='select-outfit']").on("click", (e) => this._selectOutfit(e.currentTarget.dataset.outfit));
    html.find("[data-action='tryon-outfit']").on("click", (e) => { e.stopPropagation(); this._tryOnOutfit(e.currentTarget.dataset.outfit); });
    html.find("[data-action='wear-outfit']").on("click", (e) => { e.stopPropagation(); this._wearOutfit(e.currentTarget.dataset.outfit); });
    html.find("[data-action='update-outfit']").on("click", (e) => { e.stopPropagation(); this._updateOutfit(e.currentTarget.dataset.outfit); });
    html.find("[data-action='duplicate-outfit']").on("click", (e) => { e.stopPropagation(); this._duplicateOutfit(e.currentTarget.dataset.outfit); });
    html.find("[data-action='rename-outfit']").on("click", (e) => { e.stopPropagation(); this._renameOutfit(e.currentTarget.dataset.outfit); });
    html.find("[data-action='delete-outfit']").on("click", (e) => { e.stopPropagation(); this._deleteOutfit(e.currentTarget.dataset.outfit); });
    html.find("[data-action='save-template']").on("click", () => this._saveTemplate());
    html.find("[data-action='apply-template']").on("click", (e) => this._applyTemplate(e.currentTarget.dataset.template));
    html.find("[data-action='delete-template']").on("click", (e) => { e.stopPropagation(); this._deleteTemplate(e.currentTarget.dataset.template); });
    html.find("[data-action='save-uniform']").on("click", () => this._saveUniform());
    html.find("[data-action='wear-uniform']").on("click", (e) => this._wearUniform(e.currentTarget.dataset.uniform));
    html.find("[data-action='delete-uniform']").on("click", (e) => { e.stopPropagation(); this._deleteUniform(e.currentTarget.dataset.uniform); });

    // Tailor (§15.1): customize a garment from the slot grid or the closet.
    html.find("[data-action='tailor']").on("click", (e) => {
      e.stopPropagation();
      const item = this.actor.items?.get?.(e.currentTarget.dataset.item);
      if (!careOpen()) { ui.notifications?.warn(careClosedReason()); return; }
      if (item) openTailorDialog(item, { onApplied: () => this.render(false) });
    });
    // 2026-11-25 Over / Under (care: it re-fits the pieces).
    html.find("[data-action='swap-layer']").on("click", async (e) => {
      const a = this.actor.items?.get?.(e.currentTarget.dataset.a), b = this.actor.items?.get?.(e.currentTarget.dataset.b);
      const r = await swapLayers(a, b);
      if (!r) { ui.notifications?.warn(careClosedReason() ?? "Those two can't swap."); return; }
      ui.notifications?.info(`${a.name} now over ${b.name}.`);
      this.render(false);
    });
    // 2026-11-25 drag to wear: a closet piece onto the worn stack puts it on (staged, as a click does); a worn piece onto
    // the closet takes it off. Each lands on its own layer: order comes from the garment, not where it's dropped.
    const root = html[0] ?? html;
    root.querySelectorAll?.("[data-drag-on], [data-drag-off]").forEach((el) => el.addEventListener("dragstart", (ev) => {
      ev.dataTransfer?.setData("text/plain", JSON.stringify(el.dataset.dragOn ? { on: el.dataset.dragOn } : { off: el.dataset.dragOff }));
      root.classList.add(el.dataset.dragOn ? "ncsoa-drag-on" : "ncsoa-drag-off");
    }));
    root.querySelectorAll?.("[data-drag-on], [data-drag-off]").forEach((el) => el.addEventListener("dragend", () => root.classList.remove("ncsoa-drag-on", "ncsoa-drag-off")));
    root.querySelectorAll?.("[data-drop]").forEach((zone) => {
      zone.addEventListener("dragover", (ev) => ev.preventDefault());
      zone.addEventListener("drop", (ev) => {
        ev.preventDefault(); root.classList.remove("ncsoa-drag-on", "ncsoa-drag-off");
        let d = {}; try { d = JSON.parse(ev.dataTransfer?.getData("text/plain") || "{}"); } catch { d = {}; }
        if (d.on && zone.dataset.drop === "wear") this._stage(d.on);
        else if (d.off && zone.dataset.drop === "off") this._takeOff(d.off);
      });
    });

    // Closet search: DOM-level filter (no re-render → the input keeps focus).
    const applySearch = (term) => {
      this.closetSearch = term;
      const q = term.trim().toLowerCase();
      html.find("[data-closet-name]").each((_, el) => {
        el.style.display = !q || el.dataset.closetName.includes(q) ? "" : "none";
      });
    };
    html.find("[data-control='closet-search']").on("input", (e) => applySearch(e.currentTarget.value));
    if (this.closetSearch) applySearch(this.closetSearch);
  }
}

// Back-compat: M3 callers imported the read-only app by this name.
export const WardrobeReadOnlyApp = WardrobeApp;
