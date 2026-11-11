/**
 * engine/garment-color.mjs — an icon and a colour for every piece of clothing (plan §13, R3, 2026-11-11).
 *
 * CPR ships one generic icon per clothing type, so every top looks the same. Each garment now gets the module's
 * own icon for its kind (icons/garments/<kind>.svg, drawn with the recolour sentinels: #FF00FF main, #00FFFF trim)
 * and an automatic colour:
 *   1. the item's authored colours (Style tab) — always win
 *   2. colour words in the name ("black jeans", "denim", "gold", "leather" …)
 *   3. the faction it reads as (that faction's palette)
 *   4. the CPR clothing style (Urban Flash → neon, Businesswear → charcoal …)
 * plus a small per-item shade shift, so two plain tees aren't identical. Pure.
 */

/** scSlot → icon file (icons/garments/<kind>.svg). */
export const GARMENT_ICON = Object.freeze({
  undershirt: "tee", shirt: "tee", bodysuit: "tee", harness: "vest",
  overshirt: "hoodie", hood: "hoodie",
  jacket: "jacket", coat: "coat", cloak: "coat", cape: "coat",
  vest: "vest",
  pants: "pants", leggings: "pants", kilt: "skirt", skirt: "skirt", shorts: "shorts",
  socks: "shoes", shoes: "shoes", boots: "boots",
  hat: "hat",
  glasses: "glasses", contacts: "glasses", mirrorshades: "mirrorshades",
  mask: "mask", veil: "mask", respirator: "respirator", makeup: "mask",
  gloves: "gloves", wristband: "gloves", watch: "necklace", ring: "necklace", nails: "gloves",
  necklace: "necklace", choker: "necklace", chain: "necklace", tie: "scarf", scarf: "scarf",
  pin: "necklace", badge: "necklace", patch: "necklace", charm: "necklace",
  belt: "belt", sash: "belt", holster: "belt",
  bag: "bag", backpack: "backpack",
  implantCover: "gloves",
});

/** Name words → colour (first match wins: colour words, then materials — "black jeans" is black). */
export const NAME_COLORS = Object.freeze([
  [/\bnavy\b/i, "#1f2f55"],
  [/\b(black|noir|onyx|jet)\b/i, "#25282e"],
  [/\b(white|ivory|pearl)\b/i, "#e9edf2"],
  [/\b(grey|gray|ash|slate)\b/i, "#7b8494"],
  [/\b(silver|chrome|steel)\b/i, "#c0c7d0"],
  [/\bgold(en)?\b/i, "#d4af37"],
  [/\b(maroon|burgundy|wine)\b/i, "#6e1b2a"],
  [/\b(red|crimson|scarlet)\b/i, "#b3263a"],
  [/\b(pink|rose|magenta)\b/i, "#e85fa3"],
  [/\b(purple|violet|plum)\b/i, "#7b4fc9"],
  [/\b(teal)\b/i, "#1f8a8a"],
  [/\b(cyan|aqua)\b/i, "#22c4e0"],
  [/\b(blue|cobalt|azure)\b/i, "#2d6cdf"],
  [/\b(olive|army|military)\b/i, "#6b7a3a"],
  [/\b(camo|camouflage)\b/i, "#5c6b45"],
  [/\b(green|emerald|jade)\b/i, "#3d8b4f"],
  [/\b(neon|glow)\b/i, "#39ff14"],
  [/\b(yellow|lemon|amber)\b/i, "#e3c43a"],
  [/\b(orange|rust)\b/i, "#e07b24"],
  // Materials, after the colour words.
  [/\b(denim|jeans?)\b/i, "#2f4a7a"],
  [/\b(khaki|tan|beige|sand)\b/i, "#b59b6a"],
  [/\b(brown|leather|suede|leathers)\b/i, "#5a3a26"],
  [/\b(kevlar|tactical|armou?r(ed)?)\b/i, "#3d4450"],
]);

/** CPR clothing style → [main, trim]. */
export const STYLE_COLORS = Object.freeze({
  genericChic: ["#6b7b8c", "#c9d2dc"],
  leisurewear: ["#4a7fb5", "#e9edf2"],
  businesswear: ["#2b3340", "#9aa6b8"],
  highFashion: ["#f0f0f0", "#d4af37"],
  urbanFlash: ["#ff2a6d", "#00e5ff"],
  asiaPop: ["#ff6fae", "#6fe0ff"],
  bohemian: ["#b5703c", "#e0c070"],
  bagLadyChic: ["#7a6f5a", "#9b8f75"],
  gangColors: ["#b3263a", "#1c1c1c"],
  nomadLeathers: ["#6b4a2f", "#c0a070"],
});

const DEFAULT_COLORS = ["#6b7b8c", "#c9d2dc"];

/** Is this one of CPR's (or Foundry's) generic placeholder icons, safe to replace? */
export function isGenericIcon(img) {
  if (!img) return true;
  return /\/icons\/compendium\/clothing\/generic_/i.test(img) || /^icons\/svg\//i.test(img) || /mystery-man|item-bag/i.test(img);
}

/** The garment icon kind for a slot, or null when there's no good match (keep CPR's icon). */
export const garmentKind = (scSlot) => GARMENT_ICON[scSlot] ?? null;

// ── colour helpers ──────────────────────────────────────────────────────────

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? "").trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = (rgb) => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;

/** Lighten (+) or darken (−) a colour by a fraction. */
export function shade(hex, amount) {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return toHex(rgb.map((v) => (amount >= 0 ? v + (255 - v) * amount : v * (1 + amount))));
}

/** A stable small number in [-1, 1] from an id (the per-item shade shift). */
export function jitter(id = "") {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  return ((h % 2001) / 1000) - 1;
}

/**
 * The colours a garment shows.
 * @param {object} p
 * @param {string} [p.id]        item id (for the shade shift)
 * @param {string} [p.name]
 * @param {string} [p.cprStyle]  CPR system.style
 * @param {object} [p.authored]  styleData.colors { primary, accent }
 * @param {string[]} [p.palette] the faction palette the item reads as, if any
 * @param {number} [p.jitterAmount] how far the shade shift goes (default 0.08)
 * @returns {{primary: string, accent: string, source: "authored"|"name"|"faction"|"style"|"default"}}
 */
export function garmentColors({ id = "", name = "", cprStyle = null, authored = {}, palette = null, jitterAmount = 0.08 } = {}) {
  if (authored?.primary || authored?.accent) {
    const base = STYLE_COLORS[cprStyle] ?? DEFAULT_COLORS;
    return { primary: authored.primary ?? base[0], accent: authored.accent ?? base[1], source: "authored" };
  }
  const j = jitter(id) * jitterAmount;
  const style = STYLE_COLORS[cprStyle] ?? null;
  for (const [re, hex] of NAME_COLORS) {
    if (re.test(name)) return { primary: shade(hex, j), accent: style?.[1] ?? shade(hex, 0.35), source: "name" };
  }
  if (Array.isArray(palette) && palette.length) {
    return { primary: shade(palette[0], j), accent: palette[1] ?? shade(palette[0], 0.35), source: "faction" };
  }
  if (style) return { primary: shade(style[0], j), accent: style[1], source: "style" };
  return { primary: shade(DEFAULT_COLORS[0], j), accent: DEFAULT_COLORS[1], source: "default" };
}
