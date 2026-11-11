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
  factions: FACTIONS_SEED, districts: DISTRICTS_SEED, gates: SCENE_GATES_SEED, brands: BRANDS_SEED,
});

let _regCache = null;
let _regSig = null;
function registries() {
  const custom = live(SETTINGS.CUSTOM_CONTENT, null);
  const sig = custom ? canonicalJson(custom) : "";
  if (_regCache && sig === _regSig) return _regCache;
  _regCache = buildRegistries(
    { factions: FACTIONS_SEED, districts: DISTRICTS_SEED, sceneGates: SCENE_GATES_SEED, brands: BRANDS_SEED },
    custom ?? undefined
  );
  _regSig = sig;
  return _regCache;
}
