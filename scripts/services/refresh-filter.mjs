/**
 * services/refresh-filter.mjs — which actor updates are worth recomputing style for (R0 performance).
 *
 * Live refresh used to repaint on EVERY updateActor, so each HP tick in a fight recomputed every open
 * window. Most actor updates don't touch anything a read uses. Pure (no Foundry globals) so the node gate
 * can test it; hooks/live-refresh.mjs feeds it the update's change object.
 *
 *  - IGNORED paths never matter to a read (token setup, ownership, sort, other modules' flags, death saves,
 *    armour SP ablation, Luck spending, IP, lifepath text).
 *  - HP and wound state DO feed reads (wound heat, wound danger), but only by band: 25 / 50 / 75 % by default
 *    (tunables.heat.woundInjury.woundTiers + tunables.danger.wounds). So an HP-only update refreshes only when
 *    the actor crosses a band.
 *  - Everything else refreshes (stats, Humanity, Reputation, wealth, this module's own flags, unknown paths).
 */

import { MODULE_ID } from "../constants.mjs";

/** Paths (and their children) that never change a read. */
export const IGNORED_PREFIXES = Object.freeze([
  "_id", "_stats", "prototypeToken", "ownership", "sort", "folder",
  "system.derivedStats.deathSave", "system.externalData", "system.stats.luck",
  "system.improvementPoints", "system.lifepath", "system.information",
]);

/** HP-ish paths: refresh only on a wound-band change. */
export const HP_PREFIXES = Object.freeze(["system.derivedStats.hp", "system.derivedStats.currentWoundState"]);

const under = (path, prefix) => path === prefix || path.startsWith(`${prefix}.`);

/** Flatten an update diff to dotted leaf paths ("system.derivedStats.hp.value"). */
export function changedPaths(changes, prefix = "") {
  const out = [];
  for (const [k, v] of Object.entries(changes ?? {})) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length) out.push(...changedPaths(v, p));
    else out.push(p);
  }
  return out;
}

/** Wound band index from HP: how many of the band thresholds the HP % sits at or under (0 = healthy). */
export function woundBand(hp, tunables) {
  const pct = ((hp?.value ?? 1) / Math.max(1, hp?.max ?? 1)) * 100;
  const cuts = new Set([
    ...(tunables?.heat?.woundInjury?.woundTiers ?? []).map((t) => t.maxPct),
    ...(tunables?.danger?.wounds ?? []).map((t) => t.maxPct),
  ]);
  let band = 0;
  for (const c of cuts) if (pct <= c) band++;
  return band;
}

/**
 * Classify an actor update.
 * @param {object} changes the updateActor diff
 * @returns {"none" | "hp" | "full"} none = skip; hp = refresh only if the wound band moved; full = refresh
 */
export function classifyActorChange(changes) {
  let hp = false;
  for (const path of changedPaths(changes)) {
    if (IGNORED_PREFIXES.some((p) => under(path, p))) continue;
    if (path.startsWith("flags.") && !under(path, `flags.${MODULE_ID}`)) continue; // other modules' flags
    if (HP_PREFIXES.some((p) => under(path, p))) { hp = true; continue; }
    return "full";
  }
  return hp ? "hp" : "none";
}
