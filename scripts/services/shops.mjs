/**
 * shops.mjs (services) — stocking Cyberpunk RED's own shops (2026-12-13; was the M6.6 shop browser).
 *
 * The module has no shop window any more: a shop is CPR's container actor set to Shop, where players buy and sell
 * by CPR's rules. What stays here is the GM's shop RECIPE (GM Config → Clothing → Shops): what a shop sells (where
 * from, item types, styles, brands, garments, a price band) and its price ×. A recipe can:
 *   · stock a CPR shop — a new one, or one the world has — with copies of the matching items at the recipe's price;
 *   · make a world roll table whose results point at those items, for restocks, loot or other shop modules.
 *
 * Pure core (node-tested): query matching, stock merge/dedup, price computation, sampling.
 * Thin async edges: gathering the pool (world items + chosen compendiums), the CPR shop write, the roll table.
 *
 * Prices: base × recipe priceModifier × active trend for the item's style (§14.4).
 *
 *   recipe = { id, name, note, priceModifier, stock: { count, manual: [{ uuid, name, img }], query } }
 *   query  = { sources: ["world", "<pack id>"…], types, styles, brands, slots, priceMin, priceMax, nameContains }
 *   (empty or missing fields = no limit; sources default to the world's items; count empty = everything)
 *
 * Spec: SC-Module-Architecture-Guide.md §21.1, §21.5, §14.4.
 */

import * as cpr from "../data/cpr-adapter.mjs";
import { SETTINGS } from "../constants.mjs";
import { DataStore } from "../data/data-store.mjs";
import { getStyleData } from "../data/flags.mjs";
import { trendMultiplier } from "./trends.mjs";
import { documentTableResult } from "../compat.mjs";

/** Item types a shop may sell. */
export const SELLABLE_TYPES = ["clothing", "gear", "armor", "weapon", "cyberware", "ammo", "item"];

/** The pool's "the world's own items" source key (anything else is a compendium id). */
export const WORLD_SOURCE = "world";

// ── registry ─────────────────────────────────────────────────────────────────

export function getShops() {
  return DataStore.get(SETTINGS.CONFIG_SHOPS)?.shops ?? [];
}

/** Persist the full shop list (array replaces wholesale — write-safe). */
export function setShops(shops) {
  return DataStore.set(SETTINGS.CONFIG_SHOPS, { shops });
}

// ── pure core ────────────────────────────────────────────────────────────────

/** Does an item satisfy a shop query? (null/empty query fields = no constraint) */
export function matchesQuery(item, query) {
  if (!query) return false;
  if (!SELLABLE_TYPES.includes(item.type)) return false;
  if (query.types?.length && !query.types.includes(item.type)) return false;
  if (query.styles?.length) {
    const style = cpr.getClothingStyle(item);
    if (!style || !query.styles.includes(style)) return false;
  }
  if (query.brands?.length || query.slots?.length) {
    const sd = getStyleData(item) ?? {};
    if (query.brands?.length && !query.brands.includes(sd.brand)) return false;
    if (query.slots?.length && !query.slots.includes(sd.scSlot)) return false;
  }
  const price = cpr.getPrice(item);
  if (query.priceMin != null && price < query.priceMin) return false;
  if (query.priceMax != null && price > query.priceMax) return false;
  if (query.nameContains && !item.name?.toLowerCase().includes(query.nameContains.toLowerCase())) return false;
  return true;
}

/** Resolve a shop query against an item pool. */
export function queryStock(items, query) {
  if (!query) return [];
  return (items ?? []).filter((i) => matchesQuery(i, query));
}

/** Merge manual + queried stock, de-duplicated (manual wins; uuid/id identity). */
export function mergeStock(manualItems, queriedItems) {
  const out = [];
  const seen = new Set();
  for (const item of manualItems ?? []) {
    const key = item.uuid ?? item.id;
    if (item && !seen.has(key)) { seen.add(key); out.push({ item, source: "manual" }); }
  }
  for (const item of queriedItems ?? []) {
    const key = item.uuid ?? item.id;
    if (!seen.has(key)) { seen.add(key); out.push({ item, source: "query" }); }
  }
  return out;
}

/** Shelf price: base × shop modifier × trend. */
export function computedPrice(basePrice, shop, trendModifier = 1) {
  return Math.max(0, Math.round((basePrice || 0) * (shop?.priceModifier ?? 1) * trendModifier));
}

/**
 * A random handful: `count` entries picked without repeats, kept in their original order. count empty, 0 or at
 * least the list's length = all of them. rng is injected (tests seed it).
 */
export function pickStock(entries, count, rng = Math.random) {
  const list = [...(entries ?? [])];
  const n = Number(count);
  if (!Number.isFinite(n) || n <= 0 || n >= list.length) return list;
  const idx = list.map((_, i) => i);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rng() * (idx.length - i));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx.slice(0, n).sort((a, b) => a - b).map((i) => list[i]);
}

// ── async edges ──────────────────────────────────────────────────────────────

/** The compendiums a recipe can draw from: every Item compendium in the world. [[id, label]] */
export function itemCompendiums() {
  return (game.packs?.contents ?? [])
    .filter((p) => p.documentName === "Item")
    .map((p) => [p.collection, `${p.title}${p.metadata?.packageType === "world" ? "" : ` (${game.modules?.get(p.metadata?.packageName)?.title ?? game.system?.title ?? p.metadata?.packageName})`}`])
    .sort((a, b) => a[1].localeCompare(b[1]));
}

/** Every item a query can draw from: the world's items and/or the chosen compendiums. */
export async function stockPool(query) {
  const sources = query?.sources?.length ? query.sources : [WORLD_SOURCE];
  const pool = [];
  for (const src of sources) {
    if (src === WORLD_SOURCE) { pool.push(...(game.items?.contents ?? [])); continue; }
    const pack = game.packs?.get(src);
    if (pack?.documentName === "Item") pool.push(...await pack.getDocuments());
  }
  return pool;
}

/**
 * A recipe's stock: manual refs via fromUuid + the query against its pool, merged/deduped, each entry priced.
 * @returns {Promise<{entries: {item, source, price, trended, trendMult}[], missing: object[]}>}
 */
export async function resolveShopStock(shop, { pool = null, trends = null } = {}) {
  const items = pool ?? await stockPool(shop?.stock?.query);
  const manual = [];
  const missing = [];
  for (const ref of shop?.stock?.manual ?? []) {
    const item = await fromUuid(ref.uuid).catch(() => null);
    if (item) manual.push(item);
    else missing.push(ref);
  }
  const entries = mergeStock(manual, queryStock(items, shop?.stock?.query)).map((e) => {
    const trendMult = trendMultiplier(cpr.getClothingStyle(e.item), trends ?? []);
    return { ...e, price: computedPrice(cpr.getPrice(e.item), shop, trendMult), trended: trendMult !== 1, trendMult };
  });
  return { entries, missing };
}

/**
 * Stock a CPR shop from a recipe: into `target` (a CPR shop actor) or a new shop named after the recipe.
 * Copies are made at the recipe's price, so CPR sells them at that price.
 * @returns {Promise<{actor: Actor|null, added: number, matched: number}>}
 */
export async function stockCprShop(shop, { target = null, count = undefined, trends = null, name = null } = {}) {
  const { entries } = await resolveShopStock(shop, { trends });
  const picked = pickStock(entries, count === undefined ? shop?.stock?.count : count);
  if (!picked.length) return { actor: target, added: 0, matched: entries.length };
  const actor = target ?? await cpr.createCprShop(name || shop?.name || "Shop");
  if (!actor) return { actor: null, added: 0, matched: entries.length };
  await actor.createEmbeddedDocuments("Item", picked.map((e) => cpr.shelfItemData(e.item, e.price)));
  return { actor, added: picked.length, matched: entries.length };
}

/**
 * A world roll table from a recipe: one result per item (or a random handful), pointing at the real item, so a
 * draw gives a draggable item. For restocks, loot, or another shop module.
 * @returns {Promise<{table: RollTable|null, count: number}>}
 */
export async function shopRollTable(shop, { count = undefined, trends = null } = {}) {
  const { entries } = await resolveShopStock(shop, { trends });
  const picked = pickStock(entries, count === undefined ? shop?.stock?.count : count);
  if (!picked.length) return { table: null, count: 0 };
  const results = picked.map(({ item }, i) => documentTableResult(item, [i + 1, i + 1]));
  const table = await RollTable.create({
    name: `${shop?.name || "Shop"}: stock`,
    description: shop?.note ?? "",
    formula: `1d${results.length}`,
    replacement: true,
    results,
  });
  return { table, count: results.length };
}
