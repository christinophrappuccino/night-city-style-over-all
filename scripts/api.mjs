/**
 * api.mjs — the public API surface (M9.4b, guide §4.2 Integration layer / M9).
 *
 * Exposed as game.modules.get("night-city-style-over-all").api. This is the
 * CURATED, stable surface for macros and other modules — everything here rides
 * the same §29.1 pipeline as the apps (the Engine Rule's payoff: one
 * computation path serves every surface). Additions are fine; renames and
 * removals are breaking — bump apiVersion.
 *
 * Custom hooks: see api-hooks.mjs (also exposed here as api.HOOKS).
 */

import { DataStore } from "./data/data-store.mjs";
import { backupSettings, restoreSettings, snapshotSettings } from "./data/backup.mjs";
import { computeActorReads } from "./services/style-reads.mjs";
import { previewItemCascade } from "./services/item-preview.mjs";
import { styleDataFromAe, dualReadStyleData } from "./data/sc-keys.mjs";
import { collectScMods } from "./engine/cascade.mjs";
import { migrateScItems, resolveScopeItems, classifyScItem } from "./data/migrations/002-sc-effects-to-flags.mjs";
import { getTunables, TUNABLES_DEFAULTS } from "./config/tunables.mjs";
import { SCORING_PRESETS, matchPreset } from "./config/presets.mjs";
import { getEngineConfig } from "./services/engine-config.mjs";
import { performQuickRead, buildTieredRead } from "./services/quick-read.mjs";
import { postLookbook } from "./services/chat-cards.mjs";
import { iconFor, bakeRecoloredIcon, recolorSvgText } from "./services/icon-color.mjs";
import { glossary } from "./engine/metrics.mjs";
import { WardrobeApp } from "./apps/wardrobe-app.mjs";
import { StyleCheckerApp } from "./apps/style-checker-app.mjs";
import { GMDashboardApp } from "./apps/gm-dashboard-app.mjs";
import { ShopApp } from "./apps/shop-app.mjs";
import { GMConfigApp } from "./apps/gm-config-app.mjs";
import { API_HOOKS, fireApiHook } from "./api-hooks.mjs";
import { getStyleSummary } from "./services/style-summary.mjs";
import { computeFit, computeDisguiseRoll } from "./services/red-context.mjs";
import { sceneActors } from "./services/scene-actors.mjs";
import { observerOptions } from "./services/observers.mjs";
import { metricScale } from "./engine/metrics.mjs";
import { getStyleData, patchStyleData } from "./data/flags.mjs";
import { WEAR_MODE_TOGGLE } from "./constants.mjs";
import { careOpen, careClosedReason, setCareWindow, swapLayers } from "./services/care.mjs";
import { registerContentPack, packOffers } from "./services/content-pack-registry.mjs";
import { importedPacks } from "./services/content-pack-io.mjs";

/** R2 theme hook: skins restyle the module's windows with `:root[data-ncsoa-theme="<name>"] .ncsoa { --ncsoa-*: … }`. */
function setTheme(theme) {
  const root = globalThis.document?.documentElement;
  if (!root) return;
  if (theme) root.dataset.ncsoaTheme = String(theme);
  else delete root.dataset.ncsoaTheme;
  fireApiHook(API_HOOKS.THEME_CHANGED, { theme: theme ?? null });
}

/** Build the api object attached at init. */
export function buildApi() {
  return {
    apiVersion: 1,

    // ── the engine pipeline (§29.1 — the same spine every app uses) ─────────
    /** Full reads for an actor. opts: { items, view: "self"|"observed", config } */
    computeActorReads,
    /** One item's styleData cascade, previewed (§8.3). */
    previewItemCascade,
    /** Actor-wide sc-key + styleData modifiers, dual-read (D4/M5). */
    collectScMods,

    // ── R2: the summary other modules display (~1 KB, cached per actor revision) ──
    /** opts: { observer: "street"|"faction:<key>"|"token:<actorKey>", district, gate, disguiseAs, view } */
    getStyleSummary,
    /** R1 context readouts: fits/even/stands out, and passing as a faction (Acting roll). */
    computeFit,
    computeDisguiseRoll,
    /** The people on the current scene (people only, no hidden tokens). opts: { self, includeHidden } */
    sceneActors,
    /** The observer picker's options (street, on-scene people, factions grouped by family). */
    observerOptions: (actor = null) => observerOptions(getEngineConfig(), { actors: sceneActors(actor ? { self: actor } : {}), selfId: actor?.uuid ?? actor?.id ?? null }),
    /** A metric's live bands ([{label, min}]), so a skin colours by band, not by our palette. */
    metricBands: (key) => metricScale(key, getTunables(), getEngineConfig()),
    /** Theme hook: sets :root[data-ncsoa-theme]; null clears it. */
    setTheme,
    getTheme: () => globalThis.document?.documentElement?.dataset?.ncsoaTheme ?? null,

    // ── quick reads (§16.2/§16.3) ────────────────────────────────────────────
    /** Roll a live read of `target` by `scanner` and post the whispered card. */
    performQuickRead,
    /** Compose a tiered read object without rolling or posting (pure). */
    buildTieredRead,
    /** Share an actor's committed outfit as a public lookbook card (§16.4). */
    postLookbook,

    // ── §9.1 icon recolor ────────────────────────────────────────────────────
    /** Resolve an item's display icon honoring its colorway (inline/baked/filter). */
    iconFor,
    /** Upload a recolored copy and point styleData (and optionally item.img) at it. */
    bakeRecoloredIcon,
    /** The pure sentinel-fill/dominant-fill SVG recolor (string in, string out). */
    recolorSvgText,

    // ── configuration ────────────────────────────────────────────────────────
    /** The effective tunables (defaults + the GM's overlay). */
    getTunables,
    TUNABLES_DEFAULTS,
    /** Scoring presets (§18.4 D6=B) + the overlay→preset matcher. */
    presets: { list: SCORING_PRESETS, match: matchPreset },
    /** The live engine config bundle (factions/districts/brands/…). */
    getEngineConfig,
    /** Metric definitions + live threshold bands (§19.2). */
    glossary,

    // ── data layer ───────────────────────────────────────────────────────────
    DataStore,
    backup: { backupSettings, restoreSettings, snapshotSettings },
    styleDataFromAe,
    dualReadStyleData,
    migration: { migrateScItems, resolveScopeItems, classifyScItem },

    // ── app openers ──────────────────────────────────────────────────────────
    /** Opens or focuses. Second arg: a tab id, or { tab, observer }. */
    openStyleChecker: (actor, opts) => {
      // R3: the Wardrobe replaces the Style Checker unless the GM brought the classic one back.
      let classic = false;
      try { classic = game.settings.get("night-city-style-over-all", "classicStyleChecker"); } catch { classic = false; }
      if (classic) return StyleCheckerApp.openForActor(actor, opts);
      const o = typeof opts === "string" ? {} : (opts ?? {});
      return WardrobeApp.openForActor(actor, { observer: o.observer ?? null, fold: "full" });
    },
    /** Opens or focuses. opts: { observer, slot } — observer turns on the "as they see it" lens. */
    openWardrobe: (actor, opts) => WardrobeApp.openForActor(actor, opts),
    openGMDashboard: (tab) => GMDashboardApp.open(tab),
    openShops: () => ShopApp.open(),
    openConfig: () => new GMConfigApp().render(true),
    // 2026-11-13 (Demiurge Skin): change what you're wearing from a skin's own panels.
    /** Zip a coat, raise a hood…: set (or flip) an item's wear state. */
    setWear: async (item, mode = null) => {
      const cur = getStyleData(item)?.wearMode ?? null;
      const next = mode ?? (cur ? WEAR_MODE_TOGGLE[cur] : null);
      if (!next) return null;
      await patchStyleData(item, { wearMode: next });
      return next;
    },
    /** Wash a bloodied piece: back to what it was before the blood, or worn. Refused (null) while care is closed,
     *  unless opts.force (a GM, or a skin that has already checked). */
    wash: async (item, opts = {}) => {
      if (!opts.force && !careOpen()) return null;
      const sd = getStyleData(item) ?? {};
      if (sd.condition !== "bloodied") return null;
      const to = sd.conditionBeforeBlood || "worn";
      await patchStyleData(item, { condition: to, conditionBeforeBlood: null });
      return to;
    },
    // 2026-11-25: care in downtime, and Over / Under.
    /** Can the current user wash, tailor or swap layers right now? */
    careOpen: () => careOpen(),
    /** Why not, for a tooltip (null when care is open). */
    careClosedReason: () => careClosedReason(),
    /** Open or close the care window: a skin calls this when downtime starts and ends (GM only). */
    setCareWindow: (open) => setCareWindow(open),
    /**
     * Over / Under: wear one piece over another by swapping their layers (styleData.layer). It re-fits the pieces, so
     * it's care: refused while care is closed unless opts.force. Returns [layerA, layerB] after the swap, or null.
     */
    swapLayers: (a, b, opts) => swapLayers(a, b, opts),
    /** The factions someone could pass as: [{ key, label, family }]. */
    passOptions: () => {
      const c = getEngineConfig();
      const A = c.factions?.FACTION_ARCHETYPES ?? {};
      return Object.entries(c.factions?.FACTIONS ?? {}).map(([key, f]) => ({ key, label: f.label || key, family: A[f.archetype]?.parent ?? null })).sort((a, b) => a.label.localeCompare(b.label));
    },
    /** Venues and districts, for a "where are you" picker: { venues: [{key,name,district}], districts: [{key,name}] }. */
    places: () => {
      const c = getEngineConfig();
      return {
        venues: Object.entries(c.sceneGates?.gates ?? {}).map(([key, g]) => ({ key, name: g.name ?? key, district: g.district ?? null })).sort((a, b) => a.name.localeCompare(b.name)),
        districts: Object.entries(c.districts ?? {}).map(([key, d]) => ({ key, name: d.name ?? key })).sort((a, b) => a.name.localeCompare(b.name)),
      };
    },

    // ── content packs other modules offer (clothing drops, 2026-12-13) ─────
    /** List a content pack in GM Config → Config Data → Content packs: { id, module, file, name, release?, note? }. */
    registerContentPack,
    /** Every offered pack, with whether this world imported it and whether a newer release is waiting. */
    contentPacks: () => packOffers(importedPacks(), (id) => game.modules.get(id)?.title ?? null),

    // ── custom hooks (subscribe with Hooks.on(api.HOOKS.…)) ─────────────────
    HOOKS: API_HOOKS,
  };
}
