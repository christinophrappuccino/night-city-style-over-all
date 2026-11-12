/**
 * services/registry-overlay.mjs — built-in registries + the GM's custom content (schema 3, 2026-11-11).
 *
 * The built-in factions, districts, venues (scene gates) and brands ship in `config/*.mjs` and improve with
 * each release. The GM's own work lives apart, in the CUSTOM_CONTENT world setting, as a sparse overlay:
 *
 *   { factions: { <key>: entry | null }, districts: {…}, gates: {…}, brands: {…} }
 *
 *   - a key the built-ins don't have  → a HOMEBREW entry (full entry, `homebrew: true`)
 *   - a key the built-ins do have     → the GM's EDITS to it (only the changed fields)
 *   - `null`                          → the GM HID that built-in entry
 *
 * So release fixes reach every world, and nothing the GM made is ever overwritten. Before schema 3 each
 * registry was stored whole, which froze a world on whatever seed it first saved (migration 003 converts).
 *
 * Pure: no Foundry globals. Node-gated (checks/registry-overlay.mjs).
 */

/** The four overlaid registries: CUSTOM_CONTENT field → how to reach its entry map inside the seed. */
export const REGISTRIES = Object.freeze({
  factions: { label: "Factions", mapOf: (seed) => seed?.FACTIONS, withMap: (seed, map) => ({ ...seed, FACTIONS: map }) },
  districts: { label: "Districts", mapOf: (seed) => seed, withMap: (_seed, map) => map },
  gates: { label: "Venues", mapOf: (seed) => seed?.gates, withMap: (seed, map) => ({ ...seed, gates: map }) },
  brands: { label: "Brands", mapOf: (seed) => seed?.BRANDS, withMap: (seed, map) => ({ ...seed, BRANDS: map }) },
  // 2026-11-13: types (archetypes) live beside the factions in the same seed; the GM can change them or add their own.
  archetypes: { label: "Types", mapOf: (seed) => seed?.FACTION_ARCHETYPES, withMap: (seed, map) => ({ ...seed, FACTION_ARCHETYPES: map }) },
});

export const EMPTY_CUSTOM_CONTENT = Object.freeze({ factions: {}, districts: {}, gates: {}, brands: {}, archetypes: {} });

const isPlainObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/** Deep equality for JSON-like data (key order ignored). */
export function deepEqual(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
  }
  if (!isPlainObject(a) || !isPlainObject(b)) return false;
  const ka = Object.keys(a).filter((k) => a[k] !== undefined);
  const kb = Object.keys(b).filter((k) => b[k] !== undefined);
  return ka.length === kb.length && ka.every((k) => deepEqual(a[k], b[k]));
}

/** Canonical JSON (sorted keys, undefined dropped) — stable across key order. */
export function canonicalJson(v) {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  if (isPlainObject(v)) {
    return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(v[k])}`).join(",")}}`;
  }
  return JSON.stringify(v ?? null);
}

/** Short stable fingerprint of an entry (FNV-1a 32-bit over canonical JSON, hex). */
export function fingerprint(v) {
  const s = canonicalJson(v);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * Seed map + overlay → the live map. Edits merge field by field over the built-in entry (arrays replace);
 * homebrew entries are taken whole; null hides.
 */
export function applyOverlay(seedMap = {}, overlay = {}) {
  const out = { ...seedMap };
  for (const [key, entry] of Object.entries(overlay ?? {})) {
    if (entry === null) { delete out[key]; continue; }
    if (!isPlainObject(entry)) continue;
    out[key] = seedMap[key] && !entry.homebrew ? { ...seedMap[key], ...entry } : { ...entry };
  }
  return out;
}

/** Lists of keys (rivals, allies, friend/foe) are sets: order doesn't make an edit. */
const isKeyList = (v) => Array.isArray(v) && v.every((x) => typeof x === "string");
/** "Nothing set": a cleared optional field (null, 0, "", [], {}) reads the same as one never set. */
const isEmptyValue = (v) =>
  v == null || v === 0 || v === "" || (Array.isArray(v) && !v.length) || (isPlainObject(v) && !Object.keys(v).length);
const sameField = (a, b) =>
  (isEmptyValue(a) && isEmptyValue(b)) ||
  (isKeyList(a) && isKeyList(b) ? deepEqual([...a].sort(), [...b].sort()) : deepEqual(a, b));

/** The fields of `entry` that differ from the built-in `seedEntry` (for storing an edit sparsely). */
export function diffEntry(seedEntry = {}, entry = {}) {
  const out = {};
  for (const [k, v] of Object.entries(entry)) {
    if (v === undefined || k === "homebrew") continue;
    if (!sameField(seedEntry[k], v)) out[k] = v;
  }
  return out;
}

/**
 * The overlay value to store for one entry the GM saved: null to hide, the sparse diff for a built-in
 * (or `undefined` when nothing differs — i.e. drop the key), the whole entry for homebrew.
 */
export function overlayValueFor(seedMap, key, entry) {
  if (entry === null) return seedMap?.[key] ? null : undefined;
  if (!seedMap?.[key]) return { ...entry, homebrew: true };
  const diff = diffEntry(seedMap[key], entry);
  return Object.keys(diff).length ? diff : undefined;
}

/**
 * Assemble every overlaid registry from its seed and the custom content.
 * @param {{factions, districts, sceneGates, brands}} seeds
 * @param {object} custom CUSTOM_CONTENT data
 */
export function buildRegistries(seeds, custom = EMPTY_CUSTOM_CONTENT) {
  const c = custom ?? EMPTY_CUSTOM_CONTENT;
  const build = (name, seed) => {
    const R = REGISTRIES[name];
    return R.withMap(seed, applyOverlay(R.mapOf(seed) ?? {}, c[name] ?? {}));
  };
  return {
    // Factions first, then their types over the same seed (archetypes share the factions config).
    factions: (() => {
      const f = build("factions", seeds.factions);
      if (!Object.keys(c.archetypes ?? {}).length) return f; // no type edits: the seed's own table, untouched
      return REGISTRIES.archetypes.withMap(f, applyOverlay(REGISTRIES.archetypes.mapOf(f) ?? {}, c.archetypes));
    })(),
    districts: build("districts", seeds.districts),
    sceneGates: build("gates", seeds.sceneGates),
    brands: build("brands", seeds.brands),
  };
}

// ---- faction-key hygiene ----------------------------------------------------

/** Keys renamed in the seeds (old → new). Applied to rival/ally/friend/foe lists of saved and custom data. */
export const FACTION_KEY_RENAMES = Object.freeze({
  scavengers: "scavvers",
  the_andersons: "andersons",
  arasaka_covert: "arasaka", // the arasaka entry is labelled "Arasaka (Covert Operations)"
});

/** Keys retired from the seeds (no 2045 equivalent). Dropped from lists; their own entries aren't migrated. */
export const RETIRED_FACTION_KEYS = Object.freeze(["wraiths"]);

/** Rename + drop retired keys in a faction-key list (dedupes). */
export function normalizeFactionList(list) {
  if (!Array.isArray(list)) return list;
  const out = [];
  for (const k of list) {
    const key = FACTION_KEY_RENAMES[k] ?? k;
    if (RETIRED_FACTION_KEYS.includes(key) || out.includes(key)) continue;
    out.push(key);
  }
  return out;
}

/** Normalize every faction-key list inside one entry of the given registry. */
export function normalizeEntryRefs(registry, entry) {
  if (!isPlainObject(entry)) return entry;
  const e = { ...entry };
  if (registry === "factions") {
    if (e.rivals) e.rivals = normalizeFactionList(e.rivals);
    if (e.allies) e.allies = normalizeFactionList(e.allies);
  } else if (registry === "districts" && isPlainObject(e.factions)) {
    e.factions = Object.fromEntries(Object.entries(e.factions).map(([k, v]) => [k, normalizeFactionList(v)]));
  } else if (registry === "gates" && isPlainObject(e.criteria)) {
    const c = { ...e.criteria };
    if (c.hostileFactions) c.hostileFactions = normalizeFactionList(c.hostileFactions);
    if (c.factionCheck) {
      const k = FACTION_KEY_RENAMES[c.factionCheck] ?? c.factionCheck;
      c.factionCheck = RETIRED_FACTION_KEYS.includes(k) ? null : k;
    }
    e.criteria = c;
  }
  return e;
}

/**
 * Convert one registry's OLD whole-stored map into overlay entries (migration 003).
 *  - entry unchanged from a known built-in version (its fingerprint is in `knownPrints[key]`) → dropped
 *    (the world takes the current built-in);
 *  - a built-in the GM changed → the changed fields vs the current built-in (after key hygiene);
 *  - a key the built-ins never had → homebrew;
 *  - a built-in key missing from the saved map → hidden (null), unless it was added to the built-ins later;
 *  - retired keys → dropped.
 * @param {string} registry  "factions" | "districts" | "gates" | "brands"
 * @param {object} savedMap  the world's stored entry map
 * @param {object} seedMap   the current built-in entry map
 * @param {object} knownPrints { key: [fingerprint…] } every released built-in version of each entry
 * @returns {{ overlay: object, report: {kept: string[], homebrew: string[], hidden: string[], dropped: number} }}
 */
export function convertSavedMap(registry, savedMap, seedMap, knownPrints = {}) {
  const overlay = {};
  const report = { kept: [], homebrew: [], hidden: [], dropped: 0 };
  for (const [rawKey, rawEntry] of Object.entries(savedMap ?? {})) {
    const key = registry === "factions" ? (FACTION_KEY_RENAMES[rawKey] ?? rawKey) : rawKey;
    if (registry === "factions" && RETIRED_FACTION_KEYS.includes(key)) { report.dropped++; continue; }
    if (!isPlainObject(rawEntry)) continue;
    const known = knownPrints[rawKey] ?? [];
    if (known.includes(fingerprint(rawEntry))) { report.dropped++; continue; } // an untouched built-in
    const entry = normalizeEntryRefs(registry, rawEntry);
    if (!seedMap?.[key]) {
      // Not a current built-in. If it WAS one (known prints exist) it was retired on purpose: drop it.
      if (known.length) { report.dropped++; continue; }
      overlay[key] = { ...entry, homebrew: true };
      report.homebrew.push(key);
      continue;
    }
    const diff = diffEntry(seedMap[key], entry);
    if (Object.keys(diff).length) { overlay[key] = diff; report.kept.push(key); } else report.dropped++;
  }
  // Built-ins the GM deleted from the saved map (only those that existed back then).
  for (const key of Object.keys(seedMap ?? {})) {
    if (savedMap && !(key in savedMap) && (knownPrints[key]?.length ?? 0) > 0) {
      overlay[key] = null;
      report.hidden.push(key);
    }
  }
  return { overlay, report };
}
