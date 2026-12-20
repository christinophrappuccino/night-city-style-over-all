/**
 * icon-color.mjs — the §9.1 SVG icon recolor service (M9.4c).
 *
 * Pipeline (guide §9.1, verbatim):
 *  1. fetch(item.img) → SVG source text.
 *  2. Recolor by SENTINEL CONVENTION first (our catalog icons author their
 *     fills as #FF00FF → colors.primary and #00FFFF → colors.accent — a
 *     precise string swap); stock icons with arbitrary fills fall back to
 *     tinting the DOMINANT fill.
 *  3. Display INLINE by default (data URI, zero persistence — Wardrobe,
 *     lookbook, previews); BAKED on opt-in (colors.recolorIcon +
 *     filePicker().upload → styleData.colors.recoloredImgPath).
 *  4. Raster fallback: non-SVG icons get a CSS hue-rotate filter at render.
 *
 * recolorSvgText / hueRotateFilter / svgToDataUri are PURE (node-gated by
 * checks/icon-color.mjs); only iconFor/bakeRecoloredIcon touch Foundry.
 * The sentinel-fill icon SET is the Q4 art deliverable — until it lands,
 * the dominant-fill fallback carries stock icons best-effort.
 */

import { hexToHsl } from "../engine/colors.mjs";
import { dualReadStyleData } from "../data/sc-keys.mjs";
import { patchStyleData } from "../data/flags.mjs";
import * as cpr from "../data/cpr-adapter.mjs";
import { MODULE_ID } from "../constants.mjs";
import { getTunables } from "../config/tunables.mjs";
import { withSlotDefaults } from "../engine/slot-defaults.mjs";
import { GARMENT_ICON_KINDS } from "../engine/garment-icon-list.mjs";
import { garmentKind, garmentColors, isGenericIcon, shade, GARMENT_ICON_LOOKS, stateKind, armorKind } from "../engine/garment-color.mjs";
import { textureFor, composeIcon, iconTag } from "../engine/garment-texture.mjs";
import { SETTINGS } from "../constants.mjs";

/** The look the GM picked for garment icons: "detailed" (default) or "flat". */
export function garmentIconLook() {
  try { return game.settings.get(MODULE_ID, SETTINGS.GARMENT_ICON_STYLE) === "flat" ? "flat" : "detailed"; } catch { return "detailed"; }
}
import { filePicker } from "../compat.mjs";

// ── pure core ────────────────────────────────────────────────────────────────

const SENTINEL_PRIMARY = /#ff00ff\b|#f0f\b/gi;
const SENTINEL_ACCENT = /#00ffff\b|#0ff\b/gi;
// The detailed garment icons (2026-11-12) also carry a shadow tone and a light edge, made from the main colour.
const SENTINEL_SHADE = /#ffff00\b/gi;
const SENTINEL_LIGHT = /#00ff00\b/gi;

/** Fills we never treat as "dominant" — structural, not identity. */
const STRUCTURAL_FILLS = new Set(["none", "transparent", "#000", "#000000", "#fff", "#ffffff", "currentcolor"]);

/**
 * Recolor an SVG's source text to an item's colorway.
 * Sentinel fills swap precisely; otherwise the dominant non-structural fill
 * tints to `primary` (best-effort for stock icons).
 *
 * @param {string} svgText
 * @param {{primary?: string, accent?: string}} colors
 * @returns {{ svg: string, mode: "sentinel"|"dominant"|"none", swapped: number }}
 */
export function recolorSvgText(svgText, colors = {}) {
  const { primary, accent } = colors;
  if (!svgText || (!primary && !accent)) return { svg: svgText, mode: "none", swapped: 0 };

  // 1 — sentinel convention (our catalog icons).
  let swapped = 0;
  let out = svgText;
  if (primary) out = out.replace(SENTINEL_PRIMARY, () => (swapped++, primary));
  if (accent) out = out.replace(SENTINEL_ACCENT, () => (swapped++, accent));
  if (primary) out = out.replace(SENTINEL_SHADE, () => (swapped++, shade(primary, -0.38))).replace(SENTINEL_LIGHT, () => (swapped++, shade(primary, 0.4)));
  if (swapped > 0) return { svg: out, mode: "sentinel", swapped };

  // 2 — dominant-fill fallback (stock icons, arbitrary palettes).
  if (!primary) return { svg: svgText, mode: "none", swapped: 0 };
  const counts = new Map();
  for (const m of svgText.matchAll(/(?:fill|stroke)\s*[:=]\s*["']?(#[0-9a-fA-F]{3,8})/g)) {
    const hex = m[1].toLowerCase();
    if (STRUCTURAL_FILLS.has(hex)) continue;
    counts.set(hex, (counts.get(hex) ?? 0) + 1);
  }
  const dominant = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!dominant) return { svg: svgText, mode: "none", swapped: 0 };
  const re = new RegExp(dominant.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
  out = svgText.replace(re, () => (swapped++, primary));
  return { svg: out, mode: "dominant", swapped };
}

/** SVG source → data URI usable as an <img src>. */
export function svgToDataUri(svgText) {
  return `data:image/svg+xml,${encodeURIComponent(svgText)}`;
}

/**
 * Raster fallback: a CSS filter string steering a generic icon TOWARD the
 * primary hue. Display-only, free, approximate (guide §9.1 step 4).
 * @returns {string|null} e.g. "hue-rotate(312deg) saturate(1.4)"
 */
export function hueRotateFilter(primaryHex) {
  const hsl = hexToHsl(primaryHex);
  if (!hsl) return null;
  return `hue-rotate(${Math.round(hsl.h)}deg) saturate(${hsl.s >= 0.5 ? 1.4 : 1})`;
}

// ── Foundry shell ────────────────────────────────────────────────────────────

/** Inline-recolor cache: img path + colorway → resolved icon descriptor. */
const _cache = new Map();

/**
 * Resolve an item's display icon honoring its colorway (§9.1 display modes).
 * Returns `{ src, filter }`:
 *  - baked path set → that file, no work;
 *  - SVG + colors → inline-recolored data URI (cached);
 *  - raster + colors → original src + a hue-rotate filter;
 *  - no colors / no recolorIcon opt-in for previews → original src.
 *
 * @param {Item} item
 * @param {object} [opts]
 * @param {boolean} [opts.always]  recolor even without the recolorIcon opt-in
 *                                 (the opt-in gates BAKING; previews may tint freely)
 * @returns {Promise<{src: string, filter: string|null, mode: string}>}
 */
export async function iconFor(item, { always = false } = {}) {
  const plain = { src: item?.img ?? "", filter: null, mode: "plain" };
  if (!item?.img) return plain;
  const colors = dualReadStyleData(item).styleData?.colors ?? {};
  if (colors.recoloredImgPath) return { src: colors.recoloredImgPath, filter: null, mode: "baked" };
  if (!colors.primary && !colors.accent) return plain;
  if (!always && !colors.recolorIcon) return plain;

  const key = `${item.img}|${colors.primary ?? ""}|${colors.accent ?? ""}`;
  if (_cache.has(key)) return _cache.get(key);

  let resolved = plain;
  if (item.img.toLowerCase().endsWith(".svg")) {
    try {
      const text = await (await fetch(item.img)).text();
      const { svg, mode, swapped } = recolorSvgText(text, colors);
      resolved = swapped > 0 ? { src: svgToDataUri(svg), filter: null, mode } : plain;
    } catch (e) {
      console.warn("Night City: Style Over All | icon recolor fetch failed:", item.img, e);
    }
  } else if (colors.primary) {
    resolved = { src: item.img, filter: hueRotateFilter(colors.primary), mode: "filter" };
  }
  _cache.set(key, resolved);
  return resolved;
}

/**
 * BAKE the recolor (guide §9.1 display mode 2, opt-in): upload the recolored
 * SVG to a world folder, record it on styleData.colors.recoloredImgPath, and
 * optionally point item.img at it so the tint shows on the CPR sheet/sidebar/
 * chat too. GM/owner action — writes documents.
 *
 * @param {Item} item
 * @param {object} [opts]
 * @param {boolean} [opts.setItemImg=true]
 * @returns {Promise<string|null>} the uploaded path, or null if not bakeable
 */
export async function bakeRecoloredIcon(item, { setItemImg = true } = {}) {
  const colors = dualReadStyleData(item).styleData?.colors ?? {};
  if (!item?.img?.toLowerCase().endsWith(".svg") || (!colors.primary && !colors.accent)) {
    ui.notifications?.warn("Baking needs an SVG icon and an authored colorway.");
    return null;
  }
  const text = await (await fetch(item.img)).text();
  const { svg, swapped } = recolorSvgText(text, colors);
  if (!swapped) {
    ui.notifications?.warn("No tintable fill found in this icon — nothing to bake.");
    return null;
  }
  const dir = "ncsoa-recolored";
  try { await filePicker().createDirectory("data", dir); } catch { /* exists */ }
  const name = `${item.id}-${(colors.primary ?? "").replace("#", "")}.svg`;
  const file = new File([svg], name, { type: "image/svg+xml" });
  const up = await filePicker().upload("data", dir, file, {});
  const path = up?.path;
  if (!path) return null;
  await patchStyleData(item, { colors: { ...colors, recoloredImgPath: path } });
  if (setItemImg) await item.update({ img: path });
  return path;
}

// ── R3 / plan §13: garment icons ────────────────────────────────────────────

const _garmentSvg = new Map(); // kind → svg text (fetched once)
const _garmentCache = new Map(); // item key → resolved icon

/**
 * The icon to show for a clothing item in the module's windows. A custom image keeps the colourway path above
 * (iconFor). A generic CPR/Foundry placeholder becomes the module's garment icon for its kind, coloured by
 * engine/garment-color.mjs (authored colours, name words, faction palette, CPR style).
 * @param {Item} item
 * @param {object} [opts]
 * @param {object} [opts.factions] FACTIONS registry (for the item's faction palette)
 * @returns {Promise<{src: string, filter: string|null, mode: string}>}
 */
/**
 * Everything a garment's icon depends on (2026-11-12): its kind (and worn state), the look, colours, pattern and
 * material, and corner badges. Clothing and CPR armour; null when there's no icon for it.
 */
export function garmentIconSpec(item, { factions = {} } = {}) {
  if (!item) return null;
  const isArmor = item.type === "armor";
  if (!isArmor && item.type !== cpr.ITEM_TYPE.CLOTHING) return null;
  const sd0 = dualReadStyleData(item).styleData ?? {};
  const T = getTunables().slots ?? {};
  const sd = isArmor ? sd0 : withSlotDefaults(sd0, { name: item.name, cprType: cpr.getClothingSlot(item) }, T);
  // An icon the item picked for itself (Style tab → Icon) wins over the one its garment and name would give.
  const own = GARMENT_ICON_KINDS.includes(sd0.iconKind) ? sd0.iconKind : null;
  const base = own ?? (isArmor ? armorKind({ name: item.name, img: item.getFlag?.(MODULE_ID, "bakedIcon")?.original ?? item.img, location: item.system?.location ?? "" }) : garmentKind(sd.scSlot, item.name));
  if (!base) return null;
  const wear = sd.wearMode ?? (T.defaultWearMode ?? {})[sd.scSlot] ?? null;
  const kind = stateKind(base, wear);
  // The faction it leans toward most (styleData.faction is a weighted map), if that faction has a palette.
  const topFaction = Object.entries(sd.faction ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0];
  const palette = topFaction ? factions[topFaction]?.palette ?? null : null;
  const description = cpr.getDescriptionText(item);
  const colors = garmentColors({ id: item.id, name: item.name, description, cprStyle: isArmor ? null : cpr.getClothingStyle(item), authored: sd.colors ?? {}, palette });
  if (isArmor && colors.source === "default") Object.assign(colors, { primary: shade("#3d4450", 0), accent: "#c0c7d0" });
  const texture = textureFor({ name: item.name, description, authored: { pattern: sd.pattern, material: sd.material, print: sd.print } });
  // Which corner badges show is the GM's call (setting garmentBadges; all on by default).
  let on = {};
  try { on = game.settings.get(MODULE_ID, SETTINGS.GARMENT_BADGES) ?? {}; } catch { on = {}; }
  const show = (k) => on[k] !== false;
  const badges = {
    condition: show("condition") && ["worn", "damaged", "bloodied"].includes(sd.condition) ? sd.condition : null,
    tailored: show("tailored") && sd.fit === "tailored", brand: show("brand") && Boolean(sd.brand), armor: show("armor") && isArmor,
    faction: show("faction") ? palette?.[0] ?? null : null,
  };
  return { kind, look: garmentIconLook(), colors, texture, badges };
}

/** The finished SVG text for a spec (fetched once per look and kind). */
export async function renderGarmentSvg(spec) {
  const fileKey = `${spec.look}/${spec.kind}`;
  let text = _garmentSvg.get(fileKey);
  if (!text) {
    text = await (await fetch(`modules/${MODULE_ID}/${GARMENT_ICON_LOOKS[spec.look]}/${spec.kind}.svg`)).text();
    _garmentSvg.set(fileKey, text);
  }
  return composeIcon(recolorSvgText(text, spec.colors).svg, { texture: spec.texture, colors: spec.colors, badges: spec.badges });
}

export async function garmentIconFor(item, { factions = {} } = {}) {
  if (!item) return { src: "", filter: null, mode: "plain" };
  if (!isGenericIcon(item.img)) return iconFor(item, { always: true });
  const spec = garmentIconSpec(item, { factions });
  if (!spec) return iconFor(item, { always: true });
  const key = `${item.id}|${spec.look}|${spec.kind}|${spec.colors.primary}|${spec.colors.accent}|${iconTag(spec)}`;
  if (_garmentCache.has(key)) return _garmentCache.get(key);
  let svg;
  try { svg = await renderGarmentSvg(spec); } catch (e) {
    console.warn("Night City: Style Over All | garment icon fetch failed:", spec.kind, e);
    return iconFor(item, { always: true });
  }
  const resolved = { src: svgToDataUri(svg), filter: null, mode: "garment", source: spec.colors.source };
  _garmentCache.set(key, resolved);
  return resolved;
}
