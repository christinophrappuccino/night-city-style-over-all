/**
 * checks/archetype-separation.mjs — archetype rework A1 (2026-11-12): every archetype must win the read for an outfit
 * built from its own profile (its style mix over ten pieces, its usual cost, its chrome type and amount, armour if it
 * tolerates it). Before A1, 6 of 71 lost to a look-alike; keeping this green stops new or edited archetypes from
 * becoming indistinguishable again.
 */

import { detectAllArchetypes } from "../../../scripts/engine/archetypes.mjs";
import FACTIONS from "../../../scripts/config/factions.mjs";

const CHROME = ["visible_chrome", "hidden_chrome", "fashionware", "bioware", "borgware", "display_chrome", "combat_chrome"];

export function ownOutfit(a, pieces = 10) {
  const styles = {};
  let left = pieces;
  const mix = Object.entries(a.styleProfile ?? {}).sort((x, y) => y[1] - x[1]);
  mix.forEach(([st, w], i) => {
    const take = Math.min(left, i === mix.length - 1 ? left : Math.max(1, Math.round(w * pieces)));
    if (take > 0) { styles[st] = take; left -= take; }
  });
  const chromeN = Math.round((a.chromeWeight || 0) * 10);
  const profileCounts = Object.fromEntries(CHROME.map((c) => [c, c === a.chromeProfile ? chromeN : 0]));
  return {
    collected: { styles, equippedClothing: Array(pieces).fill({}), totalCost: a.costExpectation?.sweet ?? 500, weapons: { equipped: [] }, armor: { equipped: a.armorTolerance > 0 ? [{}] : [] } },
    cyberwareData: { profileCounts, totalCount: CHROME.includes(a.chromeProfile) ? chromeN : 0 },
  };
}

export default function archetypeSeparationChecks() {
  const A = FACTIONS.FACTION_ARCHETYPES;
  const losers = [];
  for (const [key, a] of Object.entries(A)) {
    const reads = detectAllArchetypes({ ...ownOutfit(a), archetypes: A }).filter((r) => !r.isUnaffiliated);
    if (reads[0]?.key !== key) losers.push(`${key} → ${reads[0]?.key}`);
  }
  const everyday = ["civilian_service", "civilian_salaryman", "civilian_tourist"].filter((k) => A[k]?.parent === "civilian");
  return [
    { name: "archetypes — every archetype wins the read for its own outfit", actual: losers, expected: [] },
    { name: "archetypes — the three everyday additions are civilians", actual: everyday.length, expected: 3 },
  ];
}
