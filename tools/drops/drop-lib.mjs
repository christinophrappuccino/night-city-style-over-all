/**
 * tools/drops/drop-lib.mjs — clothing drops: one source file in, a compendium, icons and a content pack out
 * (2026-12-13).
 *
 * A drop is a release of new clothing, usually with a new brand. You write (or Claude writes) one source file,
 * drops-src/<id>.json:
 *
 *   {
 *     "format": "ncsoa-drop", "version": 1,
 *     "id": "hollow-saint-01", "name": "Hollow Saint: First Mass", "release": "1.0.0", "note": "…",
 *     "brands":   { "hollow_saint": { "label": "Hollow Saint", "tier": "street", … } },   // the brand registry entry
 *     "shops": [], "trends": [], "uniforms": [],                                      // optional, as in content packs
 *     "items": [
 *       { "key": "vigil-hoodie", "name": "Hollow Saint Vigil Hoodie", "slot": "jacket", "icon": "hoodie",
 *         "style": "bohemian", "price": 50, "brand": "hollow_saint",
 *         "colors": { "primary": "#1b1b22", "accent": "#c9a227" },
 *         "vibe": { "eerie": 2 }, "formality": 1, "fit": "oversized", "pattern": "graphic", "material": "knit", "print": "skull",
 *         "description": "<p>…</p>" }
 *     ]
 *   }
 *
 * Drop sources live in the add-on's own repository (night-city-style-over-all-drops/drops-src); the gate tests a copy
 * of the first drop in tests/fixtures/drops/.
 *
 * Per item, only key, name, slot, style and price are required. `icon` is a garment icon kind (engine/
 * garment-icon-list.mjs; left out, the slot and name pick one, as in the world); `cprType` is CPR's clothing type
 * (left out, the slot picks one: cpr-adapter SLOT_CPR_TYPE); `styleData` is an escape hatch merged last for any other
 * Style-tab field. The key is the item's identity: its compendium id is derived from the drop id and the key, so
 * rebuilding or releasing a new version updates items in place, never duplicates them. Never rename a key.
 *
 * Pure: validateDrop and buildDrop take the icon files and known brands in and return plain data. tools/build-drop.mjs
 * does the file work; tests/parity/checks/drops.mjs gates the bundled test drop.
 */

import { createHash } from "node:crypto";
import {
  MODULE_ID, CURRENT_SCHEMA, STYLE_KEYS, VIBE_TAGS, SC_SLOTS, COVERAGE, CONDITIONS, FORMALITY_LABELS, FITS,
  GARMENT_PATTERNS, GARMENT_MATERIALS, GARMENT_PRINTS, WEAR_MODES, BRAND_TIERS, BRAND_RECOGNITION,
} from "../../scripts/constants.mjs";
import { CLOTHING_TYPES, cprTypeForSlot, clothingItemData } from "../../scripts/data/cpr-adapter.mjs";
import { TUNABLES_DEFAULTS } from "../../scripts/config/tunables.mjs";
import { GARMENT_ICON_KINDS } from "../../scripts/engine/garment-icon-list.mjs";
import { garmentKind, stateKind, garmentColors } from "../../scripts/engine/garment-color.mjs";
import { textureFor, composeIcon } from "../../scripts/engine/garment-texture.mjs";
import { recolorSvgText } from "../../scripts/services/icon-color.mjs";
import { PACK_FORMAT, PACK_VERSION, validatePack } from "../../scripts/services/content-pack.mjs";

export const DROP_FORMAT = "ncsoa-drop";
export const DROP_VERSION = 1;
/** The add-on module the drops are released in (its own repository). */
export const DROPS_MODULE_ID = "night-city-style-over-all-drops";
/** Its clothing compendium; each drop is a folder inside it. */
export const DROPS_PACK = "clothing-drops";
/** Its roll-table compendium: one table per drop, each result pointing at the drop's item in DROPS_PACK. */
export const DROPS_TABLES_PACK = "clothing-drop-tables";

const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const KEY_RE = /^[a-z0-9][a-z0-9-]*$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const HEX_RE = /^#[0-9a-f]{6}$/i;
const PAGE_REF_RE = /\bp(g|age)?\.?\s?\d{1,3}\b/i;
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/** A stable 16-character document id from the drop id and a key. */
export const stableId = (...parts) => createHash("sha1").update(`ncsoa-drop:${parts.join(":")}`).digest("hex").slice(0, 16);

/** The icon kind a piece is drawn with (before its worn state). */
export const iconKindOf = (item) => item.icon ?? garmentKind(item.slot, item.name);

/** The worn-state icon file a piece needs (e.g. "hoodie--down" for a hood worn down). */
export function iconFileKind(item) {
  const wear = item.wearMode ?? TUNABLES_DEFAULTS.slots?.defaultWearMode?.[item.slot] ?? null;
  return stateKind(iconKindOf(item), wear);
}

/**
 * Check a drop source before building it.
 * @param {object} drop
 * @param {{ knownBrands?: object }} [opts] brands that already exist (the module's built-ins), by key
 * @returns {{ ok: boolean, errors: string[], warnings: string[] }}
 */
export function validateDrop(drop, { knownBrands = {} } = {}) {
  const errors = [];
  const warnings = [];
  if (!isObj(drop)) return { ok: false, errors: ["Not a JSON object."], warnings };
  if (drop.format !== DROP_FORMAT) errors.push(`Not a clothing drop (format "${drop.format ?? "missing"}", expected "${DROP_FORMAT}").`);
  if (drop.version !== DROP_VERSION) errors.push(`Unsupported drop version ${drop.version} (this builder reads ${DROP_VERSION}).`);
  if (!ID_RE.test(drop.id ?? "")) errors.push("The drop needs an id: lower-case letters, numbers and dashes.");
  if (!drop.name) errors.push("The drop needs a name.");
  if (!SEMVER_RE.test(drop.release ?? "")) errors.push(`The drop needs a release like "1.0.0" (got "${drop.release ?? ""}").`);

  const brands = drop.brands ?? {};
  if (!isObj(brands)) errors.push('"brands" must be an object of brand entries.');
  for (const [key, b] of Object.entries(isObj(brands) ? brands : {})) {
    const at = `brand ${key}`;
    if (!/^[a-z0-9_]+$/.test(key)) errors.push(`${at}: the key must be lower-case letters, numbers and underscores.`);
    if (!isObj(b)) { errors.push(`${at}: must be an object.`); continue; }
    if (!b.label) errors.push(`${at}: needs a label.`);
    if (!BRAND_TIERS.includes(b.tier)) errors.push(`${at}: tier must be one of ${BRAND_TIERS.join(", ")}.`);
    if (b.recognition != null && !BRAND_RECOGNITION.includes(b.recognition)) errors.push(`${at}: recognition must be one of ${BRAND_RECOGNITION.join(", ")}.`);
    for (const k of Object.keys(b.styleAffinity ?? {})) if (!STYLE_KEYS.includes(k)) errors.push(`${at}: unknown style "${k}" in styleAffinity.`);
    for (const k of Object.keys(b.vibe ?? {})) if (!VIBE_TAGS.includes(k)) errors.push(`${at}: unknown tone "${k}" in vibe.`);
    if (knownBrands[key]) warnings.push(`${at}: replaces the module's built-in brand of the same key in worlds that import this drop.`);
  }
  for (const l of ["shops", "trends", "uniforms"]) if (drop[l] !== undefined && !Array.isArray(drop[l])) errors.push(`${l} must be a list.`);

  const items = drop.items;
  if (!Array.isArray(items) || !items.length) errors.push("The drop needs at least one item.");
  const keys = new Set();
  const names = new Set();
  for (const [i, it] of (Array.isArray(items) ? items : []).entries()) {
    const at = `item ${it?.key ?? `#${i + 1}`}`;
    if (!isObj(it)) { errors.push(`${at}: must be an object.`); continue; }
    if (!KEY_RE.test(it.key ?? "")) errors.push(`${at}: needs a key (lower-case letters, numbers and dashes).`);
    else if (keys.has(it.key)) errors.push(`${at}: duplicate key.`);
    keys.add(it.key);
    if (!it.name) errors.push(`${at}: needs a name.`);
    else if (names.has(it.name)) warnings.push(`${at}: another item has the same name "${it.name}".`);
    names.add(it.name);
    if (!SC_SLOTS.includes(it.slot)) errors.push(`${at}: slot "${it.slot}" isn't a Style Over All slot.`);
    if (!STYLE_KEYS.includes(it.style)) errors.push(`${at}: style "${it.style}" isn't a Cyberpunk RED clothing style.`);
    if (!Number.isFinite(it.price) || it.price < 0) errors.push(`${at}: price must be a number of eurobucks.`);
    if (it.cprType != null && !CLOTHING_TYPES.includes(it.cprType)) errors.push(`${at}: cprType must be one of ${CLOTHING_TYPES.join(", ")}.`);
    if (it.brand != null && !(isObj(brands) && brands[it.brand]) && !knownBrands[it.brand]) errors.push(`${at}: brand "${it.brand}" isn't in this drop or the module.`);
    if (it.icon != null && !GARMENT_ICON_KINDS.includes(it.icon)) errors.push(`${at}: icon "${it.icon}" isn't a garment icon.`);
    if (it.icon == null && SC_SLOTS.includes(it.slot) && !iconKindOf(it)) errors.push(`${at}: no icon for slot "${it.slot}"; name one with "icon".`);
    if (it.colors != null) {
      for (const k of ["primary", "accent"]) if (it.colors[k] != null && !HEX_RE.test(it.colors[k])) errors.push(`${at}: colors.${k} must be a #rrggbb colour.`);
    } else warnings.push(`${at}: no colours; the icon takes them from the name, description or style.`);
    for (const [k, v] of Object.entries(it.vibe ?? {})) {
      if (!VIBE_TAGS.includes(k)) errors.push(`${at}: unknown tone "${k}".`);
      if (!Number.isFinite(v)) errors.push(`${at}: tone "${k}" needs a number.`);
    }
    if (it.formality != null && !(Number.isInteger(it.formality) && it.formality >= 0 && it.formality < FORMALITY_LABELS.length)) errors.push(`${at}: formality must be 0–${FORMALITY_LABELS.length - 1}.`);
    const oneOf = (field, list) => { if (it[field] != null && !list.includes(it[field])) errors.push(`${at}: ${field} "${it[field]}" must be one of ${list.join(", ")}.`); };
    oneOf("fit", FITS); oneOf("pattern", [...GARMENT_PATTERNS, "none"]); oneOf("material", [...GARMENT_MATERIALS, "none"]); oneOf("print", GARMENT_PRINTS);
    oneOf("condition", CONDITIONS); oneOf("coverage", COVERAGE); oneOf("wearMode", WEAR_MODES);
    if (it.layer != null && !Number.isFinite(it.layer)) errors.push(`${at}: layer must be a number.`);
    if (it.styleData != null && !isObj(it.styleData)) errors.push(`${at}: styleData must be an object.`);
    if (!it.description) warnings.push(`${at}: no description.`);
    if (PAGE_REF_RE.test(`${it.name ?? ""} ${it.description ?? ""}`)) errors.push(`${at}: looks like a book page reference; drops carry only our own text.`);
  }
  return { ok: !errors.length, errors, warnings };
}

/** The Style Over All data an item carries. */
export function itemStyleData(drop, it) {
  const sd = {
    schema: CURRENT_SCHEMA,
    _source: "drop",
    drop: drop.id,
    scSlot: it.slot,
    iconKind: iconKindOf(it),
  };
  if (it.brand) sd.brand = it.brand;
  if (it.colors) sd.colors = { ...it.colors };
  if (it.vibe && Object.keys(it.vibe).length) sd.vibe = { ...it.vibe };
  for (const f of ["formality", "fit", "pattern", "material", "print", "condition", "layer", "coverage", "wearMode"]) if (it[f] != null) sd[f] = it[f];
  return { ...sd, ...(it.styleData ?? {}) };
}

/** Where a piece's icon is served from, inside the add-on module. */
export const iconPath = (drop, it) => `modules/${DROPS_MODULE_ID}/ncsoa-icons/${drop.id}/${it.key}.svg`;

/**
 * Build a validated drop.
 * @param {object} drop
 * @param {{ iconSvg: (fileKind: string) => string, knownBrands?: object, sort?: number }} opts
 *   iconSvg reads the module's sentinel-coloured garment icon for a kind (icons/garments-detailed/<kind>.svg)
 * @returns {{ folder: object, items: object[], table: object, icons: {file: string, svg: string}[], contentPack: object }}
 */
export function buildDrop(drop, { iconSvg, knownBrands = {}, sort = 0 } = {}) {
  const folderId = stableId(drop.id, "folder");
  const folder = {
    _id: folderId, _key: `!folders!${folderId}`, name: drop.name, type: "Item", folder: null, sorting: "a",
    sort, color: null, description: drop.note ?? "", flags: { [MODULE_ID]: { drop: drop.id, release: drop.release } },
  };
  const brandLabel = (key) => drop.brands?.[key]?.label ?? knownBrands[key]?.label ?? null;
  const items = [];
  const icons = [];
  for (const [i, it] of drop.items.entries()) {
    const _id = stableId(drop.id, it.key);
    const description = it.description?.trim().startsWith("<") ? it.description : `<p>${it.description ?? ""}</p>`;
    // The icon, drawn as the world draws it (services/icon-color.mjs garmentIconSpec), so it matches once dragged in.
    const colors = garmentColors({ id: _id, name: it.name, description, cprStyle: it.style, authored: it.colors ?? {}, palette: null });
    const texture = textureFor({ name: it.name, description, authored: { pattern: it.pattern, material: it.material, print: it.print } });
    const badges = { condition: ["worn", "damaged", "bloodied"].includes(it.condition) ? it.condition : null, tailored: it.fit === "tailored", brand: Boolean(it.brand), armor: false, faction: null };
    const svg = composeIcon(recolorSvgText(iconSvg(iconFileKind(it)), colors).svg, { texture, colors, badges });
    icons.push({ file: `${drop.id}/${it.key}.svg`, svg });
    items.push({
      _id, _key: `!items!${_id}`,
      ...clothingItemData({
        name: it.name, img: iconPath(drop, it), cprType: it.cprType ?? cprTypeForSlot(it.slot), style: it.style,
        price: it.price, brand: it.brand ? brandLabel(it.brand) : null, description,
      }),
      folder: folderId, sort: (i + 1) * 100, ownership: { default: 0 }, effects: [],
      flags: { [MODULE_ID]: { styleData: itemStyleData(drop, it) } },
    });
  }
  // The drop's roll table, for shops, loot and other shop modules. Results use the v12 shape (type 2 = compendium,
  // documentCollection + documentId); v13 converts it on load to a document result with a uuid.
  const tableId = stableId(drop.id, "table");
  const table = {
    _id: tableId, _key: `!tables!${tableId}`, name: drop.name, img: items[0]?.img ?? null,
    description: drop.note ?? "", formula: `1d${items.length}`, replacement: true, displayRoll: true,
    folder: null, sort, ownership: { default: 0 }, flags: { [MODULE_ID]: { drop: drop.id, release: drop.release } },
    results: items.map((doc, i) => {
      const rid = stableId(drop.id, "table", doc._id);
      return {
        _id: rid, _key: `!tables.results!${tableId}.${rid}`, type: 2, text: doc.name, img: doc.img,
        documentCollection: `${DROPS_MODULE_ID}.${DROPS_PACK}`, documentId: doc._id,
        weight: 1, range: [i + 1, i + 1], drawn: false, flags: {},
      };
    }),
  };
  const contentPack = {
    format: PACK_FORMAT, version: PACK_VERSION, id: drop.id, name: drop.name, release: drop.release,
    note: drop.note ?? "", custom: { brands: structuredClone(drop.brands ?? {}) },
    ...(drop.shops?.length ? { shops: structuredClone(drop.shops) } : {}),
    ...(drop.trends?.length ? { trends: structuredClone(drop.trends) } : {}),
    ...(drop.uniforms?.length ? { uniforms: structuredClone(drop.uniforms) } : {}),
  };
  return { folder, items, table, icons, contentPack };
}

/** Check a built content pack with the module's own importer rules. */
export const checkContentPack = (pack, factions = {}) => validatePack(pack, { factions });

/** The add-on module's list of drops (its drops.json): what it registers with Style Over All. */
export const registration = (drop) => ({
  id: drop.id, name: drop.name, release: drop.release, note: drop.note ?? "", file: `content/${drop.id}.json`,
  items: drop.items.length, brands: Object.keys(drop.brands ?? {}),
});
