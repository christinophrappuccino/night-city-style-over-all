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
  const status = s.list
    ? (id) => (data.find((x) => x.id === id)?._pack ? "pack" : "")
    : (key) => (data[key]?._pack ? "pack" : entryStatus(set, key) ?? "built-in");
  return toCsv(toRows(data, status));
}

/** What importing this CSV text would do: { added, changed, same, errors }. */
export function planCsv(set, text) {
  return planImport(parseCsv(text), dataOf(set));
}

/** Write a plan. Returns how many entries were written. */
export async function applyCsv(set, plan) {
  const s = CSV_SETS[set];
  const writes = { ...plan.added, ...plan.changed };
  if (!Object.keys(writes).length) return 0;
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
