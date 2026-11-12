/**
 * checks/archetype-separation.mjs — archetype rework A1 (2026-11-12): every archetype must win the read for an outfit
 * built from its own profile (its style mix over ten pieces, its usual cost, its chrome type and amount, armour if it
 * tolerates it). Before A1, 6 of 71 lost to a look-alike; keeping this green stops new or edited archetypes from
 * becoming indistinguishable again.
 */

import { detectAllArchetypes } from "../../../scripts/engine/archetypes.mjs";
import FACTIONS from "../../../scripts/config/factions.mjs";
import { detectTypes } from "../../../scripts/engine/types.mjs";
import { TELLING_GARMENTS } from "../../../scripts/config/telling-garments.mjs";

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

  // A4: the new type engine, with and without telling garments on show.
  const losers2 = [];
  for (const withGarments of [false, true]) {
    for (const [key, a] of Object.entries(A)) {
      const pieces = withGarments ? (TELLING_GARMENTS[key] ?? []).slice(0, 2).map((g) => ({ name: g, garment: g })) : [];
      const reads = detectTypes({ ...ownOutfit(a), archetypes: A, pieces }).filter((r) => !r.isUnaffiliated);
      if (reads[0]?.key !== key) losers2.push(`${withGarments ? "with" : "without"} garments: ${key} → ${reads[0]?.key}`);
    }
  }
  const missingTelling = Object.keys(A).filter((k) => !(TELLING_GARMENTS[k] ?? []).length);
  const suit = A.corpo_suit;
  const suitRead = detectTypes({ ...ownOutfit(suit), archetypes: A, pieces: [{ name: "Charcoal Suit Jacket", garment: "jacket" }, { name: "Silk Tie", garment: "tie" }] })[0];
  return [
    { name: "archetypes — every archetype wins the read for its own outfit", actual: losers, expected: [] },
    { name: "archetypes — the three everyday additions are civilians", actual: everyday.length, expected: 3 },
    { name: "types (A4) — every archetype wins its own outfit, with and without telling garments", actual: losers2, expected: [] },
    { name: "types (A4) — every archetype has telling garments", actual: missingTelling, expected: [] },
    {
      name: "types (A4) — a read gives its parts and up to three reasons in plain words",
      actual: { key: suitRead.key, parts: suitRead.parts.map((p) => p.name).sort(), reasons: suitRead.reasons.length, names: suitRead.reasons.some((r) => /Charcoal Suit Jacket/.test(r)) },
      expected: { key: "corpo_suit", parts: ["chrome", "cost", "garments", "kit", "style"], reasons: 3, names: true },
    },
  ];
}
