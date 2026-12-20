/**
 * checks/card-words-door.mjs — the 2026-11-12 pass: the door lists every rule (broken, noticed, met), the Share look
 * card's words come from tunables, and outfits can be updated and duplicated.
 */

import { evaluateGate } from "../../../scripts/engine/scene-gate.mjs";
import { dripRating } from "../../../scripts/engine/ratings.mjs";
import { cohesion } from "../../../scripts/engine/profile.mjs";
import { TUNABLES_DEFAULTS } from "../../../scripts/config/tunables.mjs";
import { updateOutfitItems, duplicateOutfit } from "../../../scripts/services/outfits.mjs";

const token = (over = {}) => ({
  styleScore: 400, tier: { number: 4, grade: "B" }, styles: { businesswear: 2 }, weapons: { visible: [], concealed: [] },
  visibleChromeCount: 0, archetypes: [], socialStats: { cool: 6, personalGrooming: 5, wardrobeAndStyle: 4, reputation: 2 },
  formality: { register: 3 }, ...over,
});

export default function cardWordsDoorChecks() {
  const checks = [];
  const criteria = { minStyleScore: 300, requiredStyles: ["businesswear"], bannedStyles: ["gangColors"], visibleChromePolicy: "banned", formality: 3, minCool: 5 };
  const ok = evaluateGate({ tokenData: token(), criteria });
  checks.push({
    name: "door — someone who gets in sees every rule they met",
    actual: { status: ok.status, marks: ok.checks.map((c) => c.severity), types: ok.checks.map((c) => c.type).sort() },
    expected: { status: "green", marks: ["green", "green", "green", "green", "green"], types: ["chrome", "formality", "score", "stat", "style"] },
  });
  const bad = evaluateGate({ tokenData: token({ styles: { gangColors: 2 }, visibleChromeCount: 2, formality: { register: 2 } }), criteria });
  checks.push({
    name: "door — broken rules first, then noticed, then met; issues unchanged",
    actual: { status: bad.status, first: bad.checks[0].severity, hasNoticed: bad.checks.some((c) => c.severity === "yellow"), hasMet: bad.checks.some((c) => c.severity === "green" && c.type === "score"), issues: bad.issues.every((i) => i.severity !== "green") },
    expected: { status: "red", first: "red", hasNoticed: true, hasMet: true, issues: true },
  });

  const names = TUNABLES_DEFAULTS.ratings.dripTiers.map((t) => t.rating);
  checks.push({
    name: "card words — price bands have plain names, no emoji, and still cover every total",
    actual: { emoji: names.some((n) => /[\u{1F300}-\u{1FAFF}☀-➿]/u.test(n)), sharp: dripRating(1500).rating, rags: dripRating(0).rating, renamed: dripRating(1500, { ...TUNABLES_DEFAULTS, ratings: { ...TUNABLES_DEFAULTS.ratings, dripTiers: TUNABLES_DEFAULTS.ratings.dripTiers.map((t) => (t.minCost === 1000 ? { ...t, rating: "Clean" } : t)) } }).rating },
    expected: { emoji: false, sharp: "Sharp", rags: "Rags", renamed: "Clean" },
  });
  const coh = cohesion({ styles: { businesswear: 4 }, equippedClothing: [1, 2, 3, 4] });
  checks.push({ name: "card words — style mix has a word as well as its label", actual: { label: coh.label, word: coh.word }, expected: { label: "SIGNATURE", word: "One clear look" } });

  const list = [{ id: "a", name: "Night out", items: [{ itemId: "1", slot: "top", name: "Tee" }] }];
  const dup = duplicateOutfit(list, "a", "b", "Night out (copy)");
  const upd = updateOutfitItems(dup, "b", [{ itemId: "2", slot: "jacket", name: "Jacket" }]);
  checks.push({
    name: "outfits — duplicate makes an independent copy; update replaces only that outfit's pieces",
    actual: { n: upd.length, original: upd[0].items.map((e) => e.itemId), copy: upd[1].items.map((e) => e.itemId), name: upd[1].name },
    expected: { n: 2, original: ["1"], copy: ["2"], name: "Night out (copy)" },
  });
  return checks;
}
