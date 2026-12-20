/**
 * icon-bake.mjs — garment icons become the items' real images (GM 2026-11-12: "have them be the actual item icons in
 * the inventory, in shops, when we share them... otherwise it'll default to the normal system icons").
 *
 * The coloured icon is saved once as a small SVG file (ncsoa-icons/<look>-<kind>-<main>-<trim>.svg; pieces with the
 * same look share a file) and the item's img points at it. Only CPR's generic placeholder icons are replaced, never
 * art someone chose; the original is kept on the item (flags.<module>.bakedIcon.original) so it can go back.
 *
 * Runs on the primary GM's client only (players can't upload files): new or restyled clothing on any actor or in the
 * world is baked as it changes; GM Config → Config Data → Garment icons does every item at once, or puts them back.
 */

import { MODULE_ID, SETTINGS } from "../constants.mjs";
import * as cpr from "../data/cpr-adapter.mjs";
import { isGenericIcon } from "../engine/garment-color.mjs";
import { iconTag } from "../engine/garment-texture.mjs";
import { garmentIconSpec, renderGarmentSvg } from "./icon-color.mjs";
import { getEngineConfig } from "./engine-config.mjs";
import { filePicker } from "../compat.mjs";
import { isPrimaryGM } from "./sockets.mjs";

const DIR = "ncsoa-icons";
const _svg = new Map(); // "<look>/<kind>" → sentinel svg text
let _known = null; // file names already uploaded
const setting = (key, def) => { try { return game.settings.get(MODULE_ID, key); } catch { return def; } };

/** Where uploads go: The Forge's asset library, or the Data folder. */
const source = () => (globalThis.ForgeVTT?.usingTheForge ? "forgevtt" : "data");

/** Is this image one we baked (so it's ours to replace)? */
export const isBakedIcon = (img) => /(^|\/)ncsoa-icons\//i.test(String(img ?? ""));

/** Is this piece's image ours to set: a generic placeholder, or an icon we baked before? Clothing and CPR armour. */
export function canBake(item) {
  if (!item || (item.type !== cpr.ITEM_TYPE.CLOTHING && item.type !== "armor")) return false;
  return isGenericIcon(item.img) || isBakedIcon(item.img);
}

/** The finished SVG for a piece (look, kind and worn state, colours, pattern and material, badges) and its file name. */
export async function garmentSvg(item, { factions = getEngineConfig().factions?.FACTIONS ?? {} } = {}) {
  const spec = garmentIconSpec(item, { factions });
  if (!spec) return null;
  const hex = (h) => String(h ?? "").replace("#", "").toLowerCase();
  const tag = iconTag(spec);
  return { svg: await renderGarmentSvg(spec), name: `${spec.look}-${spec.kind}-${hex(spec.colors.primary)}-${hex(spec.colors.accent)}${tag ? `-${tag}` : ""}.svg`, look: spec.look, kind: spec.kind };
}

async function known() {
  if (_known) return _known;
  _known = new Map();
  try {
    const r = await filePicker().browse(source(), DIR);
    for (const f of r?.files ?? []) _known.set(decodeURIComponent(f.split("/").pop()), f);
  } catch {
    try { await filePicker().createDirectory(source(), DIR); } catch { /* exists, or the host made it */ }
  }
  return _known;
}

/** Upload (once) and return the path for this file. */
async function ensureFile(name, svg) {
  const files = await known();
  if (files.has(name)) return files.get(name);
  const up = await filePicker().upload(source(), DIR, new File([svg], name, { type: "image/svg+xml" }), {}, { notify: false });
  const path = up?.path ?? up?.url ?? null;
  if (path) files.set(name, path);
  return path;
}

/**
 * Put the coloured icon on one piece. Returns "baked", "same" (already right), or "skipped" (not ours to change).
 * dryRun: say what would happen, change nothing.
 */
export async function bakeItem(item, { dryRun = false, factions } = {}) {
  if (!canBake(item)) return "skipped";
  const g = await garmentSvg(item, factions ? { factions } : undefined);
  if (!g) return "skipped";
  if (decodeURIComponent(String(item.img).split("/").pop()) === g.name) return "same";
  if (dryRun) return "baked";
  const path = await ensureFile(g.name, g.svg);
  if (!path) return "skipped";
  const original = item.getFlag?.(MODULE_ID, "bakedIcon")?.original ?? (isBakedIcon(item.img) ? null : item.img);
  await item.update({ img: path, [`flags.${MODULE_ID}.bakedIcon`]: { original, look: g.look, kind: g.kind } }, { ncsoaIconBake: true });
  return "baked";
}

/** Every clothing item: the world's and every actor's. */
function everyClothing() {
  // Clothing and armour (2026-11-12): armour gets an icon from its name or CPR type, with an armour badge.
  const wearable = (i) => i.type === cpr.ITEM_TYPE.CLOTHING || i.type === "armor";
  const out = [...(game.items ?? [])].filter(wearable);
  for (const a of game.actors ?? []) for (const i of a.items ?? []) if (wearable(i)) out.push(i);
  return out;
}

/** Bake every piece (or count what would change). Returns { baked, same, skipped }. */
export async function bakeAll({ dryRun = false } = {}) {
  const tally = { baked: 0, same: 0, skipped: 0 };
  const factions = getEngineConfig().factions?.FACTIONS ?? {};
  for (const item of everyClothing()) {
    try { tally[await bakeItem(item, { dryRun, factions })]++; } catch (err) { tally.skipped++; console.warn(`${MODULE_ID} | icon bake failed for ${item.name}:`, err); }
  }
  return tally;
}

/** Put back the original image on every piece we changed. Returns how many. */
export async function unbakeAll() {
  let n = 0;
  for (const item of everyClothing()) {
    if (!isBakedIcon(item.img)) continue;
    const original = item.getFlag?.(MODULE_ID, "bakedIcon")?.original || "systems/cyberpunk-red-core/icons/compendium/clothing/generic_top.svg";
    await item.update({ img: original, [`flags.${MODULE_ID}.-=bakedIcon`]: null }, { ncsoaIconBake: true });
    n++;
  }
  return n;
}

/** Bake as clothing is made or restyled (primary GM only; skips our own updates). */
export function registerIconBaking() {
  const on = () => setting(SETTINGS.GARMENT_ICONS, true) && setting(SETTINGS.GARMENT_ICONS_ON_ITEMS, true) && isPrimaryGM();
  const pending = new Map();
  const queue = (item) => {
    if (!on() || !canBake(item)) return;
    clearTimeout(pending.get(item.uuid));
    pending.set(item.uuid, setTimeout(() => { pending.delete(item.uuid); bakeItem(item).catch((err) => console.warn(`${MODULE_ID} | icon bake failed:`, err)); }, 400));
  };
  Hooks.on("createItem", (item) => queue(item));
  Hooks.on("updateItem", (item, change, options) => {
    if (options?.ncsoaIconBake) return;
    const touched = "name" in (change ?? {}) || "img" in (change ?? {}) || change?.system?.style !== undefined || change?.system?.type !== undefined || change?.flags?.[MODULE_ID]?.styleData !== undefined;
    if (touched) queue(item);
  });
}
