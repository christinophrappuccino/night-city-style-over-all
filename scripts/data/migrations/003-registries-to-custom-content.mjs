/**
 * migrations/003-registries-to-custom-content.mjs — schema 3 (2026-11-11).
 *
 * Before schema 3 the factions, districts, scene gates (venues) and brands were stored WHOLE in world settings
 * the first time anything wrote them (the faction matrix editor, a reset, or Migration 001's journal import).
 * From then on that world never saw a seed fix again. Schema 3 reads the built-in seed directly and keeps only
 * the GM's own work in CUSTOM_CONTENT (services/registry-overlay.mjs).
 *
 * This migration converts each stored registry: entries identical to any released built-in version are
 * dropped (the world now gets the current, fixed built-in); real GM edits are kept as field diffs; GM-made
 * entries become homebrew; deleted built-ins become hidden. Faction keys are cleaned on the way (scavengers →
 * scavvers, the_andersons → andersons; retired keys dropped). The old settings are left in place untouched
 * (the runner's automatic pre-migration backup also holds them) but nothing reads them any more.
 *
 * Non-destructive and idempotent: existing CUSTOM_CONTENT entries win over converted ones.
 */

import { MODULE_ID, SETTINGS } from "../../constants.mjs";
import { DataStore } from "../data-store.mjs";
import { REGISTRIES, convertSavedMap } from "../../services/registry-overlay.mjs";
import { LEGACY_SEED_PRINTS } from "./legacy-seed-prints.mjs";
import FACTIONS_SEED from "../../config/factions.mjs";
import DISTRICTS_SEED from "../../config/districts.mjs";
import SCENE_GATES_SEED from "../../config/scene-gates.mjs";
import BRANDS_SEED from "../../config/brands.mjs";

const LOG = "Night City: Style Over All | migration 003 |";

const SOURCES = [
  { registry: "factions", key: SETTINGS.CONFIG_FACTIONS, seed: FACTIONS_SEED },
  { registry: "districts", key: SETTINGS.CONFIG_DISTRICTS, seed: DISTRICTS_SEED },
  { registry: "gates", key: SETTINGS.CONFIG_SCENE_GATES, seed: SCENE_GATES_SEED },
  { registry: "brands", key: SETTINGS.CONFIG_BRANDS, seed: BRANDS_SEED },
];

/** Was this world setting ever written (vs. reading back the registered default)? */
function isStored(key) {
  try {
    const store = game.settings.storage.get("world");
    return !!(store?.getSetting?.(`${MODULE_ID}.${key}`) ?? store?.find?.((s) => s.key === `${MODULE_ID}.${key}`));
  } catch {
    return false;
  }
}

export async function migration003() {
  const custom = foundry.utils.deepClone(DataStore.get(SETTINGS.CUSTOM_CONTENT) ?? {});
  const summary = {};

  for (const { registry, key, seed } of SOURCES) {
    custom[registry] ??= {};
    if (!isStored(key)) { summary[registry] = "built-in (never saved)"; continue; }
    const R = REGISTRIES[registry];
    const savedMap = R.mapOf(DataStore.get(key));
    if (!savedMap || typeof savedMap !== "object") { summary[registry] = "nothing to convert"; continue; }
    const { overlay, report } = convertSavedMap(registry, savedMap, R.mapOf(seed), LEGACY_SEED_PRINTS[registry] ?? {});
    for (const [k, v] of Object.entries(overlay)) if (!(k in custom[registry])) custom[registry][k] = v;
    summary[registry] = report;
  }

  await DataStore.set(SETTINGS.CUSTOM_CONTENT, custom);
  console.log(`${LOG} saved registries converted to custom content.`, summary);
  return summary;
}
