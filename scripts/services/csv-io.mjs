/**
 * services/csv-io.mjs — the Foundry side of spreadsheets (2026-11-12): export a list as CSV, plan an import, apply it.
 * The parsing and the diff are pure in csv.mjs. Registries write through custom-content (only the difference from
 * the built-in is stored); shops, trends and uniforms replace the matching ids in their lists.
 */

import { getEngineConfig } from "./engine-config.mjs";
import { saveEntries, entryStatus } from "./custom-content.mjs";
import { getShops, setShops } from "./shops.mjs";
import { getTrends, setTrends } from "./trends.mjs";
import { getUniforms, setUniforms } from "./uniforms.mjs";
import { toRows, toCsv, parseCsv, planImport } from "./csv.mjs";
import { DataStore } from "../data/data-store.mjs";
import { SETTINGS, FORMALITY_LABELS } from "../constants.mjs";
import { getTunables } from "../config/tunables.mjs";
import { TELLING_GARMENTS } from "../config/telling-garments.mjs";
import { dualReadStyleData } from "../data/sc-keys.mjs";
import { updateStyleData } from "../data/flags.mjs";

/** Clothing items (2026-11-13): one row per item, keyed by its UUID; who has it is for reading only. */
const ITEM_COLS = ["scSlot", "brand", "formality", "condition", "fit", "pattern", "material", "colors", "vibe", "print"];
function clothingMap() {
  const out = {};
  const add = (item, owner) => {
    if (item.type !== "clothing") return;
    const sd = dualReadStyleData(item).styleData ?? {};
    out[item.uuid] = { name: item.name, owner, ...Object.fromEntries(ITEM_COLS.map((k) => [k, sd[k] ?? null])) };
  };
  for (const i of globalThis.game?.items ?? []) add(i, "");
  for (const a of globalThis.game?.actors ?? []) for (const i of a.items ?? []) add(i, a.name);
  return out;
}
async function applyClothing(writes) {
  let n = 0;
  for (const [uuid, row] of Object.entries(writes)) {
    const item = await fromUuid(uuid);
    if (!item || item.type !== "clothing") continue;
    const sd = foundry.utils.deepClone(dualReadStyleData(item).styleData ?? {});
    for (const k of ITEM_COLS) {
      if (!(k in row)) continue;
      const v = row[k];
      if (v === null || v === "" || (typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length)) delete sd[k];
      else sd[k] = k === "formality" ? Number(v) : v;
    }
    await updateStyleData(item, sd);
    n++;
  }
  return n;
}
/** Types: register, tones and telling garments (the tuning overlay); label and family are for reading only. */
function typesMap() {
  const T = getTunables();
  const A = globalThis.game ? (getEngineConfig().factions?.FACTION_ARCHETYPES ?? {}) : {};
  return Object.fromEntries(Object.entries(A).map(([k, a]) => [k, {
    label: a.label ?? k, family: a.parent ?? "",
    register: T.tone?.typeRegister?.[k] ?? null,
    tones: T.tone?.familyTones?.[k] ?? [],
    telling: T.types?.telling?.[k] ?? TELLING_GARMENTS[k] ?? [],
  }]));
}
async function applyTypes(writes) {
  const o = foundry.utils.deepClone(DataStore.get(SETTINGS.TUNABLES) || {});
  o.tone ??= {}; o.tone.typeRegister ??= {}; o.tone.familyTones ??= {};
  o.types ??= {}; o.types.telling ??= {};
  for (const [k, row] of Object.entries(writes)) {
    const reg = row.register;
    if (reg === null || reg === "" || reg === undefined) delete o.tone.typeRegister[k];
    else o.tone.typeRegister[k] = Number.isFinite(Number(reg)) ? Number(reg) : Math.max(0, FORMALITY_LABELS.indexOf(String(reg)));
    if (Array.isArray(row.tones) && row.tones.length) o.tone.familyTones[k] = row.tones; else delete o.tone.familyTones[k];
    if (Array.isArray(row.telling)) o.types.telling[k] = row.telling;
  }
  await DataStore.set(SETTINGS.TUNABLES, o);
  return Object.keys(writes).length;
}

/** What can go to a spreadsheet, in the order the picker shows them. */
export const CSV_SETS = {
  // Borrowed tone tastes (from the built-in venue or the district, engine-config withVenueTastes) are left out, so a
  // round trip doesn't save them as the GM's own.
  gates: { label: "Venues", map: () => Object.fromEntries(Object.entries(getEngineConfig().sceneGates?.gates ?? {}).map(([k, g]) => {
    if (!g?.criteria?.tasteFrom) return [k, g];
    const { likesVibe, dislikesVibe, tasteFrom, ...criteria } = g.criteria;
    void likesVibe; void dislikesVibe; void tasteFrom;
    return [k, { ...g, criteria }];
  })) },
  districts: { label: "Districts", map: () => getEngineConfig().districts ?? {} },
  factions: { label: "Factions", map: () => getEngineConfig().factions?.FACTIONS ?? {} },
  brands: { label: "Brands", map: () => getEngineConfig().brands?.BRANDS ?? {} },
  shops: { label: "Shops", list: getShops, set: setShops },
  trends: { label: "Trends", list: getTrends, set: setTrends },
  uniforms: { label: "Uniforms", list: getUniforms, set: setUniforms },
  items: { label: "Clothing items", map: clothingMap, apply: applyClothing, status: () => "item", noAdd: true },
  types: { label: "Types", map: typesMap, apply: applyTypes, status: () => "type", noAdd: true },
};

const dataOf = (set) => { const s = CSV_SETS[set]; return s.list ? (s.list() ?? []) : s.map(); };

/** [{ key, label, count }] for the picker. */
export function csvSetList() {
  return Object.entries(CSV_SETS).map(([key, s]) => {
    const d = dataOf(key);
    return { key, label: s.label, count: Array.isArray(d) ? d.length : Object.keys(d).length };
  });
}

/** The whole list as CSV text, with a read-only `_status` column (built-in / edited / homebrew / pack). */
export function exportCsv(set) {
  const s = CSV_SETS[set];
  const data = dataOf(set);
  const status = s.status ?? (s.list
    ? (id) => (data.find((x) => x.id === id)?._pack ? "pack" : "")
    : (key) => (data[key]?._pack ? "pack" : entryStatus(set, key) ?? "built-in"));
  return toCsv(toRows(data, status));
}

/** What importing this CSV text would do: { added, changed, same, errors }. */
export function planCsv(set, text) {
  const plan = planImport(parseCsv(text), dataOf(set));
  // Items and types can't be made from a spreadsheet: a row with an unknown key is skipped, not added.
  if (CSV_SETS[set].noAdd && Object.keys(plan.added).length) {
    plan.errors = [...plan.errors, ...Object.keys(plan.added).map((k) => `${k}: not in this world, skipped`)];
    plan.added = {};
  }
  return plan;
}

/** Write a plan. Returns how many entries were written. */
export async function applyCsv(set, plan) {
  const s = CSV_SETS[set];
  const writes = { ...plan.added, ...plan.changed };
  if (!Object.keys(writes).length) return 0;
  if (s.apply) return s.apply(writes);
  if (s.list) {
    const byId = new Map((s.list() ?? []).map((x) => [x.id, x]));
    for (const [id, e] of Object.entries(writes)) byId.set(id, { ...e, id });
    await s.set([...byId.values()]);
  } else {
    // An imported row becomes the GM's own (saveEntries drops a pack's tag).
    await saveEntries(set, writes);
  }
  return Object.keys(writes).length;
}
