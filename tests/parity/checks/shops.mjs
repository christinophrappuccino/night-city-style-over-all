/**
 * checks/shops.mjs — shop recipe core (stocking CPR shops, 2026-12-13) (aggregate; fixture-independent).
 *
 * Verifies services/shops.mjs (the pure parts):
 *  1. matchesQuery — type / style / price-band / name filters, each independently;
 *  2. queryStock + mergeStock — manual wins dedup, query fills the rest;
 *  3. computedPrice — base × shop modifier × trend (rounded, floored at 0);
 *  4. brand / garment filters (style data);
 *  5. pickStock — a seeded random handful.
 */

import { matchesQuery, queryStock, mergeStock, computedPrice, pickStock } from "../../../scripts/services/shops.mjs";

const item = (id, { type = "clothing", style = "asiaPop", price = 100, name = `Item ${id}` } = {}) => ({
  id, name, type, uuid: `World.Item.${id}`,
  system: { equipped: "owned", type: "jacket", style, price: { market: price } },
});

export default function shopChecks() {
  const checks = [];

  const kimono = item("kimono", { style: "asiaPop", price: 500, name: "Silk Kimono" });
  const parka = item("parka", { style: "nomadLeathers", price: 80, name: "Dust Parka" });
  const deck = item("deck", { type: "gear", style: null, price: 900, name: "Cyberdeck Case" });
  const skillDoc = { id: "s", name: "Skill", type: "skill", system: {} };
  const pool = [kimono, parka, deck, skillDoc];

  // 1 — each filter axis works independently.
  checks.push({
    name: "shops.matchesQuery — filter axes",
    actual: {
      byType: queryStock(pool, { types: ["gear"] }).map((i) => i.id),
      byStyle: queryStock(pool, { styles: ["asiaPop"] }).map((i) => i.id),
      byBand: queryStock(pool, { priceMin: 100, priceMax: 600 }).map((i) => i.id),
      byName: queryStock(pool, { nameContains: "kim" }).map((i) => i.id),
      anything: queryStock(pool, {}).map((i) => i.id),         // sellable types only
      nullQuery: queryStock(pool, null),
      skillNeverSells: matchesQuery(skillDoc, {}),
    },
    expected: {
      byType: ["deck"],
      byStyle: ["kimono"],
      byBand: ["kimono"],
      byName: ["kimono"],
      anything: ["kimono", "parka", "deck"],
      nullQuery: [],
      skillNeverSells: false,
    },
  });

  // 2 — merge: manual picks win the dedup; query fills the rest.
  const merged = mergeStock([kimono], queryStock(pool, { styles: ["asiaPop", "nomadLeathers"] }));
  checks.push({
    name: "shops.mergeStock — manual wins, query fills",
    actual: merged.map((e) => ({ id: e.item.id, source: e.source })),
    expected: [
      { id: "kimono", source: "manual" },   // present in both → manual entry only
      { id: "parka", source: "query" },
    ],
  });

  // 3 — pricing: base × shop modifier × trend, rounded.
  const boutique = { priceModifier: 1.5 };
  checks.push({
    name: "shops.computedPrice — modifier & trend hook",
    actual: {
      list: computedPrice(100, { priceModifier: 1 }),
      marked: computedPrice(500, boutique),
      trended: computedPrice(100, boutique, 1.2),
      rounded: computedPrice(99, { priceModifier: 1.075 }),
      floored: computedPrice(100, { priceModifier: -2 }),
      defaulted: computedPrice(100, {}),
    },
    expected: { list: 100, marked: 750, trended: 180, rounded: 106, floored: 0, defaulted: 100 },
  });

  // 4 — brand and garment filters read the item's style data (clothing drops, 2026-12-13).
  const branded = (id, brand, scSlot) => ({ ...item(id), flags: { "night-city-style-over-all": { styleData: { brand, scSlot } } } });
  const saintHood = branded("hood", "hollow_saint", "hoodie");
  const saintBoots = branded("boots", "hollow_saint", "boots");
  const otherHood = branded("other", "rustwerk", "hoodie");
  const bpool = [saintHood, saintBoots, otherHood, kimono];
  checks.push({
    name: "shops.matchesQuery — brands and garments",
    actual: {
      byBrand: queryStock(bpool, { brands: ["hollow_saint"] }).map((i) => i.id),
      bySlot: queryStock(bpool, { slots: ["hoodie"] }).map((i) => i.id),
      both: queryStock(bpool, { brands: ["hollow_saint"], slots: ["hoodie"] }).map((i) => i.id),
      unbrandedNeverMatches: matchesQuery(kimono, { brands: ["hollow_saint"] }),
    },
    expected: { byBrand: ["hood", "boots"], bySlot: ["hood", "other"], both: ["hood"], unbrandedNeverMatches: false },
  });

  // 5 — a random handful: no repeats, original order, seeded.
  const seq = [0.9, 0.1, 0.5, 0.3];
  const seeded = () => { let k = 0; return () => seq[k++ % seq.length]; };
  const ten = Array.from({ length: 10 }, (_, i) => i);
  const three = pickStock(ten, 3, seeded());
  checks.push({
    name: "shops.pickStock — sample without repeats",
    actual: {
      all: pickStock(ten, null).length, zero: pickStock(ten, 0).length, more: pickStock(ten, 50).length,
      three: three.length, distinct: new Set(three).size, ordered: three.every((v, i) => i === 0 || three[i - 1] < v),
      repeatable: JSON.stringify(pickStock(ten, 3, seeded())) === JSON.stringify(three),
    },
    expected: { all: 10, zero: 10, more: 10, three: 3, distinct: 3, ordered: true, repeatable: true },
  });

  return checks;
}
