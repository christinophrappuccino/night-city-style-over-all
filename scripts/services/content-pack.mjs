/**
 * services/content-pack.mjs — content packs: share and import factions, districts, venues, brands, shops, trends,
 * uniforms and clothing as one JSON file (R4, 2026-11-11).
 *
 *   {
 *     "format": "ncsoa-content-pack", "version": 1, "id": "nc2045", "name": "…", "note": "…",
 *     "custom":   { "factions": {}, "districts": {}, "gates": {}, "brands": {} },   // schema-3 custom content
 *     "shops": [], "trends": [], "uniforms": [],                                     // registry lists (by id)
 *     "items": []                                                                     // CPR item data (clothing)
 *   }
 *
 * A pack lands in the world's custom content with every entry tagged `_pack: <id>`, so re-importing a newer version
 * replaces its own entries and "remove pack" takes out exactly what it brought. The GM's own work (untagged) is
 * never overwritten unless they choose to. The pack file itself stays wherever the GM keeps it: canon-heavy packs
 * (the private Night City 2045 one) never ship with the module.
 *
 * Pure (no Foundry globals): node-gated. The GM Config app does the file picking and the writes.
 */

export const PACK_FORMAT = "ncsoa-content-pack";
export const PACK_VERSION = 1;
const REGS = ["factions", "districts", "gates", "brands", "archetypes"];
const LISTS = ["shops", "trends", "uniforms"];
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Check a pack before importing.
 * @param {object} pack
 * @param {object} [live] { factions: liveFactionMap } — to check faction keys the pack refers to
 * @returns {{ ok: boolean, errors: string[], warnings: string[], counts: object }}
 */
export function validatePack(pack, { factions = {} } = {}) {
  const errors = [];
  const warnings = [];
  if (!isObj(pack)) return { ok: false, errors: ["Not a JSON object."], warnings, counts: {} };
  if (pack.format !== PACK_FORMAT) errors.push(`Not a Style Over All content pack (format "${pack.format ?? "missing"}").`);
  if (pack.version !== PACK_VERSION) errors.push(`Unsupported pack version ${pack.version} (this module reads ${PACK_VERSION}).`);
  if (!pack.id || !/^[a-z0-9_-]+$/i.test(pack.id)) errors.push("The pack needs an id (letters, numbers, - or _).");
  const custom = pack.custom ?? {};
  if (!isObj(custom)) errors.push('"custom" must be an object.');
  for (const r of REGS) if (custom[r] !== undefined && !isObj(custom[r])) errors.push(`custom.${r} must be an object of entries.`);
  for (const l of LISTS) if (pack[l] !== undefined && !Array.isArray(pack[l])) errors.push(`${l} must be a list.`);
  if (pack.items !== undefined && !Array.isArray(pack.items)) errors.push("items must be a list.");
  if (errors.length) return { ok: false, errors, warnings, counts: {} };

  // Faction keys the pack refers to must exist in the world or in the pack.
  const known = new Set([...Object.keys(factions), ...Object.keys(custom.factions ?? {})]);
  const check = (keys, where) => { for (const k of keys ?? []) if (k && !known.has(k)) warnings.push(`${where}: unknown faction "${k}"`); };
  for (const [k, f] of Object.entries(custom.factions ?? {})) { check(f?.rivals, `faction ${k} rivals`); check(f?.allies, `faction ${k} allies`); }
  for (const [k, d] of Object.entries(custom.districts ?? {})) for (const role of ["controlling", "friendly", "hostile"]) check(d?.factions?.[role], `district ${k}.${role}`);
  for (const [k, g] of Object.entries(custom.gates ?? {})) { check(g?.criteria?.hostileFactions, `venue ${k}`); check(g?.criteria?.factionCheck ? [g.criteria.factionCheck] : [], `venue ${k}`); }
  for (const u of pack.uniforms ?? []) check(u?.group?.key ? [u.group.key] : [], `uniform ${u?.id}`);
  for (const l of LISTS) {
    const ids = (pack[l] ?? []).map((x) => x?.id);
    if (ids.some((id) => !id)) warnings.push(`${l}: an entry has no id (it will be skipped).`);
    if (new Set(ids).size !== ids.length) warnings.push(`${l}: duplicate ids.`);
  }
  for (const it of pack.items ?? []) if (!it?.name || !it?.type) warnings.push("items: an item has no name or type (it will be skipped).");
  return { ok: true, errors, warnings, counts: packCounts(pack) };
}

/** How much a pack carries, by section. */
export function packCounts(pack) {
  const c = {};
  for (const r of REGS) c[r] = Object.keys(pack?.custom?.[r] ?? {}).length;
  for (const l of LISTS) c[l] = (pack?.[l] ?? []).length;
  c.items = (pack?.items ?? []).length;
  return c;
}

/**
 * Merge a pack into custom content.
 * @param {object} custom   the world's custom content (not mutated)
 * @param {object} pack
 * @param {{ keepMine?: boolean }} [opts] keepMine: never overwrite an entry the GM made or changed themselves
 * @returns {{ custom: object, added: number, updated: number, skipped: string[] }}
 */
export function mergePackIntoCustom(custom = {}, pack, { keepMine = true } = {}) {
  // A re-import replaces the pack's previous version wholesale (entries the new version dropped go too).
  const before = structuredClone(custom ?? {});
  const out = removePackFromCustom(before, pack.id);
  let added = 0, updated = 0;
  const skipped = [];
  for (const r of REGS) {
    out[r] ??= {};
    for (const [key, entry] of Object.entries(pack.custom?.[r] ?? {})) {
      if (!isObj(entry)) continue;
      const mine = out[r][key];
      if (mine !== undefined && keepMine) { skipped.push(`${r}.${key}`); continue; }
      if (before[r]?.[key] !== undefined) updated++; else added++;
      out[r][key] = { ...entry, _pack: pack.id };
    }
  }
  out._packs = { ...(out._packs ?? {}), [pack.id]: { name: pack.name ?? pack.id, note: pack.note ?? "", release: pack.release ?? null, counts: packCounts(pack) } };
  return { custom: out, added, updated, skipped };
}

/** Merge a pack's list section (shops/trends/uniforms) into the world's list, by id. */
export function mergePackList(list = [], packList = [], packId, { keepMine = true } = {}) {
  const out = (list ?? []).filter((x) => x?._pack !== packId); // the pack's previous version goes
  const skipped = [];
  for (const entry of packList ?? []) {
    if (!entry?.id) continue;
    const i = out.findIndex((x) => x?.id === entry.id);
    if (i >= 0 && out[i]?._pack !== packId && keepMine) { skipped.push(entry.id); continue; }
    const tagged = { ...entry, _pack: packId };
    if (i >= 0) out[i] = tagged; else out.push(tagged);
  }
  return { list: out, skipped };
}

/** Take a pack's entries back out (the GM's own work stays). */
export function removePackFromCustom(custom = {}, packId) {
  const out = structuredClone(custom ?? {});
  for (const r of REGS) {
    for (const [key, entry] of Object.entries(out[r] ?? {})) if (entry?._pack === packId) delete out[r][key];
  }
  if (out._packs) delete out._packs[packId];
  return out;
}
export const removePackFromList = (list = [], packId) => (list ?? []).filter((x) => x?._pack !== packId);

/**
 * Export the GM's own work (entries no pack brought) as a pack, to share homebrew.
 * @param {object} custom
 * @param {object} lists { shops, trends, uniforms }
 * @param {{ id, name, note }} meta
 */
export function exportHomebrewPack(custom = {}, lists = {}, { id = "my-homebrew", name = "My homebrew", note = "" } = {}) {
  const pick = (map) => Object.fromEntries(Object.entries(map ?? {}).filter(([, v]) => v !== null && !v?._pack));
  const pack = { format: PACK_FORMAT, version: PACK_VERSION, id, name, note, custom: {} };
  for (const r of REGS) pack.custom[r] = pick(custom[r]);
  for (const l of LISTS) pack[l] = (lists[l] ?? []).filter((x) => !x?._pack);
  pack.items = [];
  return pack;
}
