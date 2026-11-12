/**
 * engine-config.mjs — Integration-layer config provider for the engine.
 *
 * The engine functions are pure and take their config (RATING_FORMULA, TIERS,
 * FACTIONS/FACTION_ARCHETYPES/ROLE_PROFILES, cyberware tables, districts) as plain
 * arguments. This service assembles those from the world settings (the source of
 * truth, guide §3 D3) via DataStore, falling back to the bundled seed when settings
 * aren't available yet (early boot, non-Foundry test context, or a never-written key).
 *
 * It lives in services/ — it touches game.settings (through DataStore), so it is NOT
 * engine code; the engine stays game-free. Apps call getEngineConfig() and hand the
 * result to the pipeline (services/style-reads.mjs).
 *
 * Spec: SC-Module-Architecture-Guide.md §4.1, §4.2, §5.3
 */

import { SETTINGS } from "../constants.mjs";
import { DataStore } from "../data/data-store.mjs";

import RATINGS_SEED from "../config/ratings.mjs";
import FACTIONS_SEED from "../config/factions.mjs";
import CYBERWARE_SEED from "../config/cyberware.mjs";
import DISTRICTS_SEED from "../config/districts.mjs";
import SCENE_GATES_SEED from "../config/scene-gates.mjs";
import BRANDS_SEED from "../config/brands.mjs";
import { buildRegistries, canonicalJson } from "./registry-overlay.mjs";
import { getTunables } from "../config/tunables.mjs";
import { districtTone } from "../engine/auto-tone.mjs";

/** DataStore.get(key) with a hard seed fallback (settings unregistered / absent). */
function live(key, seed) {
  try {
    const data = DataStore.get(key);
    return data ?? seed;
  } catch {
    return seed; // game.settings not ready (boot / node) — use the bundled seed
  }
}

/**
 * Assemble the engine-ready config bundle from settings (seed fallback).
 * @returns {{ratings, factions, cyberware, districts, sceneGates, brands}}
 *   ratings    = { RATING_FORMULA, TIERS }
 *   factions   = { FACTIONS, FACTION_ARCHETYPES, ROLE_PROFILES }
 *   cyberware  = { CYBERWARE_CATEGORIES, CYBERWARE_VISIBILITY, HUMANITY_CONFIG }
 *   districts  = { <KEY>: { name, modifiers, … } }
 *   sceneGates = { gates: { <KEY>: { name, icon, criteria, … } } }
 *   brands     = { BRANDS: { <key>: { label, tier, styleAffinity, … } } } (§13.1, M9.1)
 */
export function getEngineConfig() {
  return {
    ratings: live(SETTINGS.CONFIG_RATINGS, RATINGS_SEED),
    cyberware: live(SETTINGS.CONFIG_CYBERWARE, CYBERWARE_SEED),
    ...registries(),
  };
}

/**
 * Schema 3: factions, districts, venues (scene gates) and brands = the built-in seed + the GM's custom content
 * (homebrew, edits, hidden entries). Cached on the custom content so a render doesn't re-merge 90+ factions.
 * Callers must treat the result as read-only (deepClone before editing, as the faction matrix does).
 */
/** The built-in seed of each overlaid registry (custom-content.mjs diffs edits against these). */
export const REGISTRY_SEEDS = Object.freeze({
  factions: FACTIONS_SEED, districts: DISTRICTS_SEED, gates: SCENE_GATES_SEED, brands: BRANDS_SEED, archetypes: FACTIONS_SEED,
});

let _regCache = null;
let _regSig = null;
function registries() {
  const custom = live(SETTINGS.CUSTOM_CONTENT, null);
  let toneT = {};
  try { toneT = getTunables().tone ?? {}; } catch { toneT = {}; }
  const sig = (custom ? canonicalJson(custom) : "") + "|" + canonicalJson(toneT.districtTypes ?? {});
  if (_regCache && sig === _regSig) return _regCache;
  _regCache = withVenueTastes(buildRegistries(
    { factions: FACTIONS_SEED, districts: DISTRICTS_SEED, sceneGates: SCENE_GATES_SEED, brands: BRANDS_SEED },
    custom ?? undefined
  ), toneT);
  _regSig = sig;
  return _regCache;
}

/**
 * Venues without their own tone taste (2026-11-12): the built-in venue of the same key lends its taste (an imported
 * pack may replace a venue's rules wholesale), else the venue's district does (engine/auto-tone districtTone). The
 * borrowed taste is marked `tasteFrom` so editors can tell it from one the GM set. New objects; seeds untouched.
 */
function withVenueTastes(reg, toneT) {
  const gates = reg?.sceneGates?.gates;
  if (!gates) return reg;
  const seedGates = SCENE_GATES_SEED.gates ?? {};
  const out = {};
  for (const [key, g] of Object.entries(gates)) {
    const c = g?.criteria ?? {};
    if (Array.isArray(c.likesVibe) || Array.isArray(c.dislikesVibe)) { out[key] = g; continue; }
    const seed = seedGates[key]?.criteria;
    const d = g?.district ? reg.districts?.[g.district] : null;
    const taste = seed?.likesVibe ? { likes: seed.likesVibe, dislikes: seed.dislikesVibe ?? [], from: "built-in" }
      : d ? { ...districtTone(d, toneT), from: "district" } : null;
    out[key] = taste
      ? { ...g, criteria: { ...c, likesVibe: [...taste.likes], dislikesVibe: [...taste.dislikes], tasteFrom: taste.from } }
      : g;
  }
  return { ...reg, sceneGates: { ...reg.sceneGates, gates: out } };
}
