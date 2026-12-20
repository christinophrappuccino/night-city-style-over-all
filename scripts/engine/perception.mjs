/**
 * perception.mjs — the scan lens (Stage 6): scan-tier thresholds + tier banding.
 *
 * Pure. The dialog/animation/roll in PerceptionGate.promptScan is presentation +
 * RNG (Integration layer); the ENGINE part is just the threshold math and the
 * roll-total → tier mapping, both extracted here. Constants from Tunables.
 *
 * Ports: PerceptionGate.promptScan threshold logic + StyleCheckerApp.scanTier banding.
 * Spec: SC-Module-Architecture-Guide.md §29.1 (Stage 6), §24, §4.1, §18
 */

import { getTunables } from "../config/tunables.mjs";

/**
 * Scan thresholds for reading a target, shifted up by the target's composure (COOL).
 * @param {number} targetCool effective COOL of the scanned target
 * @returns {{minimal:number, partial:number, full:number, coolShift:number}}
 */
export function scanThresholds(targetCool = 0, tunables = getTunables()) {
  const P = tunables.perception;
  const coolShift = Math.floor((targetCool || 0) / P.coolShiftDivisor);
  return {
    minimal: P.scanThresholds.minimal + coolShift,
    partial: P.scanThresholds.partial + coolShift,
    full: P.scanThresholds.full + coolShift,
    coolShift,
  };
}

/**
 * RED's d10 (core, Critical Success / Critical Failure): a natural 10 explodes (roll again, add), a natural 1 fumbles (roll again, subtract).
 * Pure: the caller rolls the dice (so Foundry's dice UI shows them) and passes the faces in.
 * @param {number} first   the first d10 face
 * @param {number} [second] the follow-up face, rolled only when first is 10 or 1
 * @returns {{total:number, crit: "success"|"failure"|null, needsSecond: boolean}}
 */
export function redD10(first, second = null) {
  if (first === 10) return { total: second == null ? 10 : 10 + second, crit: "success", needsSecond: second == null };
  if (first === 1) return { total: second == null ? 1 : 1 - second, crit: "failure", needsSecond: second == null };
  return { total: first, crit: null, needsSecond: false };
}

/**
 * Map a scan roll total (INT + PER + 1d10) to an information tier.
 * @param {number} rollTotal
 * @param {{minimal:number, partial:number, full:number}} thresholds
 * @returns {"full"|"partial"|"minimal"|"failed"}
 */
export function scanTier(rollTotal, thresholds) {
  if (rollTotal >= thresholds.full) return "full";
  if (rollTotal >= thresholds.partial) return "partial";
  if (rollTotal >= thresholds.minimal) return "minimal";
  return "failed";
}

/**
 * The exact distribution of one RED d10 (a natural 10 adds a second d10; a natural 1 subtracts one).
 * @returns {Map<number, number>} total → probability
 */
export function redD10Distribution() {
  const dist = new Map();
  const add = (v, p) => dist.set(v, (dist.get(v) ?? 0) + p);
  for (let f = 2; f <= 9; f++) add(f, 0.1);
  for (let s = 1; s <= 10; s++) { add(10 + s, 0.01); add(1 - s, 0.01); }
  return dist;
}

/**
 * Opposed check odds (RED core: the attacker must BEAT the defender; ties go to the defender).
 * @param {number} defenderBase  STAT + skill (+ bonuses) of the side that wins ties
 * @param {number} attackerBase
 * @returns {number} probability the defender holds (0–1)
 */
export function defenderHolds(defenderBase, attackerBase) {
  const d = [...redD10Distribution()];
  let p = 0;
  for (const [a, pa] of d) for (const [b, pb] of d) if (defenderBase + a >= attackerBase + b) p += pa * pb;
  return Math.round(p * 1000) / 1000;
}
