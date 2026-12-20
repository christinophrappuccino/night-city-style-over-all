/**
 * services/content-pack-io.mjs — the Foundry side of content packs (R4): import into the world, remove, export.
 * The merge logic is pure in content-pack.mjs; this file writes settings and items.
 */

import { MODULE_ID, SETTINGS } from "../constants.mjs";
import { DataStore } from "../data/data-store.mjs";
import { getCustomContent } from "./custom-content.mjs";
import { getEngineConfig } from "./engine-config.mjs";
import { getShops, setShops } from "./shops.mjs";
import { getTrends, setTrends } from "./trends.mjs";
import { getUniforms, setUniforms } from "./uniforms.mjs";
import {
  validatePack, mergePackIntoCustom, mergePackList, removePackFromCustom, removePackFromList, exportHomebrewPack,
} from "./content-pack.mjs";

const LISTS = {
  shops: [getShops, setShops],
  trends: [getTrends, setTrends],
  uniforms: [getUniforms, setUniforms],
};

/** Packs imported into this world: [{ id, name, note, counts }]. */
export function importedPacks() {
  const meta = getCustomContent()._packs ?? {};
  return Object.entries(meta).map(([id, m]) => ({ id, ...m }));
}

/**
 * Import a pack (GM only). Re-importing the same id replaces what it brought.
 * @param {object} pack
 * @param {{ keepMine?: boolean, items?: boolean }} [opts]
 * @returns {Promise<{ ok, errors, warnings, added, updated, skipped, items: { created, updated } }>}
 */
export async function importPack(pack, { keepMine = true, items = true } = {}) {
  const check = validatePack(pack, { factions: getEngineConfig().factions?.FACTIONS ?? {} });
  if (!check.ok) return { ...check, added: 0, updated: 0, skipped: [], items: { created: 0, updated: 0 } };

  const merged = mergePackIntoCustom(getCustomContent(), pack, { keepMine });
  await DataStore.set(SETTINGS.CUSTOM_CONTENT, merged.custom);

  const skipped = [...merged.skipped];
  for (const [section, [get, set]] of Object.entries(LISTS)) {
    if (!(pack[section] ?? []).length) continue;
    const r = mergePackList(get(), pack[section], pack.id, { keepMine });
    skipped.push(...r.skipped.map((id) => `${section}.${id}`));
    await set(r.list);
  }

  const itemResult = items ? await importItems(pack) : { created: 0, updated: 0 };
  return { ok: true, errors: [], warnings: check.warnings, added: merged.added, updated: merged.updated, skipped, items: itemResult };
}

/** Create or update the pack's items in a world Item folder named after the pack. */
async function importItems(pack) {
  const list = (pack.items ?? []).filter((it) => it?.name && it?.type);
  if (!list.length) return { created: 0, updated: 0 };
  let folder = game.folders.find((f) => f.type === "Item" && f.getFlag?.(MODULE_ID, "pack") === pack.id);
  if (!folder) folder = await Folder.create({ name: pack.name ?? pack.id, type: "Item", flags: { [MODULE_ID]: { pack: pack.id } } });
  const existing = game.items.filter((i) => i.folder?.id === folder.id);
  const toCreate = [];
  const toUpdate = [];
  for (const raw of list) {
    const data = foundry.utils.deepClone(raw);
    delete data._id; delete data._key;
    data.folder = folder.id;
    foundry.utils.setProperty(data, `flags.${MODULE_ID}.pack`, pack.id);
    const match = existing.find((i) => i.name === data.name && i.type === data.type);
    if (match) toUpdate.push({ _id: match.id, ...data });
    else toCreate.push(data);
  }
  if (toCreate.length) await Item.createDocuments(toCreate);
  if (toUpdate.length) await Item.updateDocuments(toUpdate);
  return { created: toCreate.length, updated: toUpdate.length, folder: folder.name };
}

/** Take a pack back out of custom content and the lists. Its items stay (the GM deletes the folder if wanted). */
export async function removePack(packId) {
  await DataStore.set(SETTINGS.CUSTOM_CONTENT, removePackFromCustom(getCustomContent(), packId));
  for (const [get, set] of Object.values(LISTS)) {
    const before = get();
    const after = removePackFromList(before, packId);
    if (after.length !== before.length) await set(after);
  }
}

/** The GM's own factions/districts/venues/brands/shops/trends/uniforms as a shareable pack. */
export function exportHomebrew(meta = {}) {
  return exportHomebrewPack(getCustomContent(), { shops: getShops(), trends: getTrends(), uniforms: getUniforms() }, {
    id: meta.id ?? `homebrew-${game.world?.id ?? "world"}`,
    name: meta.name ?? `${game.world?.title ?? "My"} homebrew`,
    note: meta.note ?? "",
  });
}
