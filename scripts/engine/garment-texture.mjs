/**
 * engine/garment-texture.mjs — patterns, materials and corner badges on garment icons (GM 2026-11-12: "having
 * materials/patterns/texture would be great. All of the above").
 *
 * A piece's NAME (then its description) says its pattern ("camo", "plaid", "leopard"…) and its material ("leather",
 * "latex", "mesh"…). Each is a small SVG layer drawn inside the garment's main shape (the icon's clip "m", at its
 * <!--ncsoa-pattern--> slot), in the piece's own colours, so a camo leather jacket shows both. Corner badges say how
 * the piece is: worn, damaged or bloodied; tailored; a brand piece; a faction's gear (a dot in their colour); armour.
 * Pure: words and colours in, SVG text out.
 */

import { shade } from "./garment-color.mjs";
import { PRINTS, printSvg } from "./garment-prints.mjs";

/**
 * Pattern words, first match wins: [key, words in a NAME, words in a DESCRIPTION]. Descriptions are prose, so they
 * leave out words that mean other things there ("easily spotted", "a quick check", "torn between", "shows off his
 * chrome", "pairs with jeans", "lace-up").
 */
export const PATTERN_WORDS = Object.freeze([
  ["tiedye", /\btie-?dye/i],
  ["opticamo", /\b(opti(cal)?[- ]?camo|thermoptic|active camo|cloaking (fabric|suit))\b/i],
  ["chameleon", /\b(chameleon|colou?r[- ]shift(ing)?|smart[- ]colou?r|mood fabric)\b/i],
  ["glitch", /\b(glitch(ed|y)?|datamosh(ed)?|corrupted print)\b/i],
  ["holo", /\b(holo(graphic)?|iridescent|prismatic|rainbow|oil-?slick)\b/i],
  ["camo", /\b(camo(uflage)?|digi-?camo|woodland|urban camo)\b/i],
  ["animal", /\b(leopard|cheetah|animal[- ]print|zebra|snake ?skin|python|croc(odile)?|tiger[- ]print)\b/i],
  ["hazard", /\b(hazard|caution stripes?|warning stripes?|chevrons?)\b/i],
  ["plaid", /\b(plaid|tartan|flannel|check(ed|ered)?|gingham|houndstooth|argyle)\b/i, /\b(plaid|tartan|flannel|checked|checkered|gingham|houndstooth|argyle)\b/i],
  ["stripes", /\b(stripe[sd]?|pinstripe[sd]?|breton|striped|candy-?stripe|pajama|pyjama)\b/i, /\b(stripes|pinstripes?|pinstriped|breton|striped)\b/i],
  ["floral", /\b(floral|flowers?|flowery|hawaiian|aloha|sakura|blossoms?|paisley|botanical)\b/i, /\b(floral|flowery|hawaiian|aloha|sakura print|paisley|botanical print)\b/i],
  ["polka", /\b(polka|dots|dotted|spotted)\b/i, /\b(polka[- ]dots?|polka-?dotted)\b/i],
  ["graphic", /\b(kanji|katakana|hanzi|graphic print|logo print|brand print|slogan)\b/i],
  ["circuit", /\b(circuit|led|light-?up|glow(ing)? lines|neon trim|tron|lumi(nous)?)\b/i, /\b(circuit[- ]?(print|lines|pattern|traces)|led strips?|light-?up)\b/i],
  ["distressed", /\b(ripped|distressed|torn|shredded|frayed|destroyed|tattered)\b/i, /\b(ripped|distressed|shredded|frayed)\b/i],
]);
/** Material words, first match wins: [key, words in a NAME, words in a DESCRIPTION]. */
export const MATERIAL_WORDS = Object.freeze([
  ["smart", /\b(smart ?fabric|smart ?textile|e-?textile|nano-?weave|living fabric)\b/i],
  ["latex", /\b(latex|pvc|vinyl|rubber(ized)?|patent|wet-?look)\b/i, /\b(latex|pvc|vinyl|patent leather|wet-?look)\b/i],
  ["chrome", /\b(chrome|metallic|mirror(ed)?|foil|lam[eé]|liquid metal)\b/i, /\b(metallic|lam[eé]|foil|mirror(ed)? finish|liquid metal|chrome-?plated|chrome finish)\b/i],
  ["sequins", /\b(sequin(s|ned)?|glitter(y)?|sparkl(e|y|ing)|beaded|rhinestones?|crystals?)\b/i, /\b(sequin(s|ned)?|glitter(y)?|beaded|rhinestones?)\b/i],
  ["reflective", /\b(reflective|retro-?reflective|hi-?vis|3m)\b/i],
  ["carbon", /\b(carbon[- ]?fib(er|re)|carbon weave|kevlar weave)\b/i],
  ["mesh", /\b(mesh|fishnets?|net(ted)?|sheer)\b/i, /\b(mesh|fishnets?)\b/i],
  ["lace", /\blace(?![- ]?ups?)\b|\b(lacy|crochet(ed)?)\b/i],
  ["fur", /\b(fur|faux-?fur|shearling|sherpa|fleece|fuzzy|mohair|plush)\b/i, /\b(fur|faux-?fur|shearling|sherpa|fleece|mohair)\b/i],
  ["leather", /\b(leathers?|synth-?leather|pleather|suede|nappa)\b/i],
  ["denim", /\b(denim|jeans?|chambray)\b/i, /\b(denim|chambray)\b/i],
  ["ripstop", /\b(rip-?stop|tech ?nylon|cordura|ballistic nylon|nylon)\b/i],
  ["knit", /\b(knit(ted)?|ribbed|cable|wool(len)?|cashmere|sweater)\b/i, /\b(knit(ted)?|ribbed|cable-?knit|wool(len)?|cashmere)\b/i],
  ["tweed", /\b(tweed|boucl[eé]|herringbone)\b/i],
  ["silk", /\b(silk(y)?|satin|velvet|chiffon|charmeuse)\b/i],
]);

const inName = (list, text) => (list.find(([, re]) => re.test(text)) ?? [null])[0];
const inDesc = (list, text) => (list.find(([, re, d]) => (d ?? re).test(text)) ?? [null])[0];
/**
 * A piece's pattern and material: what its Style tab says ("none" for none), else its name, else the start of its
 * description (with the stricter description words). Its print (engine/garment-prints.mjs) only ever comes from the
 * Style tab, never from words: "Brass Lotus" must not grow a lotus.
 */
export function textureFor({ name = "", description = "", authored = {} } = {}) {
  const desc = String(description).replace(/<[^>]+>/g, " ").slice(0, 200);
  const pick = (set, list) => (set === "none" ? null : set || inName(list, name) || inDesc(list, desc) || null);
  const print = PRINTS[authored.print] ? authored.print : null;
  return { pattern: pick(authored.pattern, PATTERN_WORDS), material: pick(authored.material, MATERIAL_WORDS), ...(print ? { print } : {}) };
}

// ── the layers (64×64, drawn inside the main shape) ──────────────────────────
const rects = (fn) => Array.from({ length: 16 }, (_, i) => fn(i)).join("");
const PATTERN = {
  camo: ({ p }) => {
    const a = shade(p, -0.35), b = shade(p, 0.25), c = shade(p, -0.6);
    return `<path fill="${a}" d="M2 10 Q12 4 20 12 Q16 20 6 18 Z M30 6 Q42 2 46 12 Q38 18 30 14 Z M8 34 Q20 28 26 38 Q18 46 8 42 Z M36 30 Q50 26 58 36 Q50 44 38 40 Z M14 52 Q26 48 30 58 Q20 62 12 60 Z M44 50 Q56 48 60 58 Q50 62 42 58 Z"/>`
      + `<path fill="${b}" d="M20 20 Q28 16 34 24 Q28 30 20 28 Z M48 16 Q58 14 60 22 Q54 28 46 24 Z M2 46 Q10 44 12 50 Q6 54 2 52 Z M28 44 Q36 42 38 48 Q32 52 28 50 Z"/>`
      + `<path fill="${c}" d="M24 2 Q30 0 32 4 Q28 8 24 6 Z M50 40 Q56 38 58 44 Q54 46 50 44 Z M4 26 Q10 24 12 28 Q8 32 4 30 Z"/>`;
  },
  plaid: ({ a }) => `<g fill="${a}" fill-opacity=".38">${rects((i) => `<rect x="0" y="${i * 12}" width="64" height="4"/><rect x="${i * 12}" y="0" width="4" height="64"/>`)}</g><g stroke="#0d0d0d" stroke-opacity=".28" stroke-width=".8">${rects((i) => `<path d="M0 ${i * 12 + 8} H64 M${i * 12 + 8} 0 V64"/>`)}</g>`,
  stripes: ({ a }) => `<g fill="${a}" fill-opacity=".55">${rects((i) => `<rect x="0" y="${i * 8 + 2}" width="64" height="3"/>`)}</g>`,
  animal: ({ p }) => {
    const d = shade(p, -0.6);
    const spot = (x, y) => `<path fill="none" stroke="${d}" stroke-width="1.6" d="M${x} ${y} q3 -3 6 0 q1 4 -2 5 q-4 1 -4 -5 Z"/><circle cx="${x + 3}" cy="${y + 1.5}" r="1.1" fill="${shade(p, -0.3)}"/>`;
    return [[4, 6], [20, 4], [36, 8], [52, 4], [10, 20], [28, 18], [46, 22], [4, 34], [20, 32], [38, 36], [54, 32], [12, 48], [30, 46], [48, 50], [20, 58], [40, 58]].map(([x, y]) => spot(x, y)).join("");
  },
  floral: ({ a }) => {
    const f = (x, y, c) => `<g fill="${c}">${[[0, -2.4], [2.3, -0.8], [1.4, 2], [-1.4, 2], [-2.3, -0.8]].map(([dx, dy]) => `<circle cx="${x + dx}" cy="${y + dy}" r="1.6"/>`).join("")}<circle cx="${x}" cy="${y}" r="1" fill="#f6e27a"/></g>`;
    return [[8, 10], [26, 6], [44, 12], [58, 6], [14, 26], [34, 24], [52, 28], [6, 42], [24, 40], [42, 44], [58, 42], [14, 56], [34, 58], [52, 56]].map(([x, y], i) => f(x, y, i % 2 ? a : "#f2f2f2")).join("");
  },
  polka: ({ a }) => `<g fill="${a}" fill-opacity=".85">${Array.from({ length: 64 }, (_, i) => { const r = Math.floor(i / 8), c = i % 8; return `<circle cx="${c * 8 + (r % 2 ? 4 : 0) + 2}" cy="${r * 8 + 2}" r="1.5"/>`; }).join("")}</g>`,
  holo: () => `<g fill-opacity=".38">${["#ff4fd8", "#4ff0ff", "#fff36b", "#7cff8a", "#a77bff"].map((c, i) => `<path fill="${c}" d="M${-20 + i * 18} 64 L${i * 18} 64 L${44 + i * 18} 0 L${24 + i * 18} 0 Z"/>`).join("")}</g>`,
  tiedye: () => `<g fill="none" stroke-width="5" stroke-opacity=".45">${["#ff4f8b", "#ffb34f", "#fff36b", "#4fd8ff", "#a77bff", "#4fff9d"].map((c, i) => `<circle cx="32" cy="32" r="${6 + i * 6}" stroke="${c}"/>`).join("")}</g>`,
  distressed: () => `<g stroke="#0d0d0d" stroke-opacity=".7" stroke-width="1.4" stroke-linecap="round"><path d="M14 20 l6 2 M40 30 l7 -1 M22 46 l5 3 M44 50 l6 1"/></g><g stroke="#f2f2f2" stroke-opacity=".7" stroke-width=".8"><path d="M15 23 l1 2 M17 23 l1 2 M41 33 l1 2 M44 33 l1 2 M23 49 l1 2 M45 53 l1 2"/></g>`,
  opticamo: ({ p }) => `<g fill="none" stroke="#ffffff" stroke-opacity=".32" stroke-width="1.4">${Array.from({ length: 9 }, (_, i) => `<path d="M-4 ${i * 8 + 2} Q12 ${i * 8 - 3} 28 ${i * 8 + 2} T60 ${i * 8 + 2} T92 ${i * 8 + 2}"/>`).join("")}</g><rect x="0" y="0" width="64" height="64" fill="${shade(p, 0.55)}" fill-opacity=".28"/>`,
  chameleon: ({ p, a }) => `<g fill-opacity=".5"><path fill="${a}" d="M-10 64 L20 0 L40 0 L10 64 Z"/><path fill="${shade(a, 0.35)}" d="M30 64 L60 0 L80 0 L50 64 Z"/><path fill="${shade(p, 0.4)}" d="M10 64 L40 0 L50 0 L20 64 Z"/></g>`,
  glitch: ({ a }) => `<g fill-opacity=".55"><rect x="-4" y="12" width="40" height="3" fill="#ff2bd6"/><rect x="20" y="16" width="48" height="2" fill="#2bf3ff"/><rect x="6" y="34" width="36" height="3" fill="#2bf3ff"/><rect x="30" y="38" width="38" height="2" fill="#ff2bd6"/><rect x="-2" y="52" width="30" height="3" fill="${a}"/></g>`,
  hazard: () => `<g fill-opacity=".62">${Array.from({ length: 12 }, (_, i) => `<path fill="${i % 2 ? "#141414" : "#f2c400"}" d="M${i * 8 - 32} 64 L${i * 8 - 24} 64 L${i * 8 + 40} 0 L${i * 8 + 32} 0 Z"/>`).join("")}</g>`,
  graphic: ({ a }) => `<g fill="none" stroke="${a}" stroke-width="2.4" stroke-linecap="square" stroke-opacity=".85"><path d="M22 18 H42 M32 14 V30 M24 24 L40 24 M26 30 L22 40 M38 30 L42 40 M24 44 H40 V54 H24 Z M32 44 V54"/></g>`,
  circuit: ({ a }) => `<g fill="none" stroke="${a}" stroke-width="1.3" stroke-linecap="round"><path d="M8 4 V20 H20 V34 M56 6 V18 H44 V30 H34 M10 60 V46 H24 V40 M54 60 V48 H40"/></g><g fill="${a}"><circle cx="20" cy="34" r="1.6"/><circle cx="34" cy="30" r="1.6"/><circle cx="24" cy="40" r="1.6"/><circle cx="40" cy="48" r="1.6"/></g>`,
};
const MATERIAL = {
  smart: ({ a }) => `<g fill="none" stroke="${a}" stroke-opacity=".38" stroke-width=".9"><path d="M4 10 H20 V22 H36 M60 14 H44 V30 M8 40 H24 V52 M56 44 H40 V58"/></g><g fill="${a}" fill-opacity=".6"><circle cx="36" cy="22" r="1.2"/><circle cx="44" cy="30" r="1.2"/><circle cx="24" cy="52" r="1.2"/><circle cx="40" cy="58" r="1.2"/></g>`,
  reflective: () => `<g fill="#ffffff" fill-opacity=".75"><rect x="0" y="30" width="64" height="3"/><rect x="0" y="44" width="64" height="3"/></g><g fill="#c0c7d0" fill-opacity=".6"><rect x="0" y="33" width="64" height="1"/><rect x="0" y="47" width="64" height="1"/></g>`,
  carbon: () => `<g>${Array.from({ length: 256 }, (_, i) => { const r = Math.floor(i / 16), c = i % 16; return `<rect x="${c * 4}" y="${r * 4}" width="4" height="2" fill="${(r + c) % 2 ? "#ffffff" : "#0d0d0d"}" fill-opacity="${(r + c) % 2 ? ".14" : ".28"}" transform="${(r + c) % 2 ? "" : `rotate(90 ${c * 4 + 2} ${r * 4 + 2})`}"/>`; }).join("")}</g>`,
  ripstop: () => `<g stroke="#ffffff" stroke-opacity=".2" stroke-width=".6">${Array.from({ length: 16 }, (_, i) => `<path d="M${i * 4} 0 V64 M0 ${i * 4} H64"/>`).join("")}</g>`,
  leather: () => `<path fill="#ffffff" fill-opacity=".22" d="M6 -4 L14 -4 L2 68 L-6 68 Z M22 -4 L25 -4 L13 68 L10 68 Z"/>`,
  latex: () => `<path fill="#ffffff" fill-opacity=".55" d="M10 -4 L15 -4 L5 68 L0 68 Z"/><path fill="#ffffff" fill-opacity=".3" d="M20 -4 L22 -4 L12 68 L10 68 Z M46 -4 L50 -4 L44 68 L40 68 Z"/>`,
  chrome: () => `<g fill-opacity=".45"><path fill="#ffffff" d="M0 0 L20 0 L0 30 Z M30 64 L64 22 L64 40 L44 64 Z"/><path fill="#0d0d0d" fill-opacity=".25" d="M20 0 L40 0 L0 52 L0 30 Z"/></g>`,
  sequins: () => `<g>${Array.from({ length: 100 }, (_, i) => { const r = Math.floor(i / 10), c = i % 10; return `<circle cx="${c * 6.4 + (r % 2 ? 3.2 : 0) + 1}" cy="${r * 6.4 + 1}" r="1.5" fill="${(r + c) % 3 ? "#ffffff" : "#c0c7d0"}" fill-opacity="${(r * 7 + c * 3) % 5 ? ".45" : ".85"}"/>`; }).join("")}</g>`,
  mesh: () => `<g stroke="#0d0d0d" stroke-opacity=".5" stroke-width=".7">${Array.from({ length: 17 }, (_, i) => `<path d="M${i * 8 - 32} 0 L${i * 8 + 32} 64 M${i * 8 + 32} 0 L${i * 8 - 32} 64"/>`).join("")}</g>`,
  lace: () => `<g fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width=".8">${Array.from({ length: 36 }, (_, i) => { const r = Math.floor(i / 6), c = i % 6; return `<circle cx="${c * 11 + (r % 2 ? 5.5 : 0) + 3}" cy="${r * 11 + 3}" r="3.2"/>`; }).join("")}</g>`,
  fur: () => `<g stroke="#ffffff" stroke-opacity=".35" stroke-width="1" stroke-linecap="round">${Array.from({ length: 60 }, (_, i) => { const x = (i * 37) % 64, y = (i * 23) % 64; return `<path d="M${x} ${y} l1.5 3"/>`; }).join("")}</g>`,
  denim: () => `<g stroke="#ffffff" stroke-opacity=".3" stroke-width=".6">${Array.from({ length: 44 }, (_, i) => `<path d="M${i * 3 - 64} 0 L${i * 3} 64"/>`).join("")}</g>`,
  knit: () => `<g stroke="#0d0d0d" stroke-opacity=".3" stroke-width="1">${Array.from({ length: 22 }, (_, i) => `<path d="M${i * 3} 0 V64"/>`).join("")}</g><g stroke="#ffffff" stroke-opacity=".16" stroke-width=".8">${Array.from({ length: 22 }, (_, i) => `<path d="M${i * 3 + 1.4} 0 V64"/>`).join("")}</g>`,
  tweed: () => `<g>${Array.from({ length: 120 }, (_, i) => `<rect x="${(i * 29) % 64}" y="${(i * 17) % 64}" width="1.2" height="1.2" fill="${i % 2 ? "#ffffff" : "#0d0d0d"}" fill-opacity=".3"/>`).join("")}</g>`,
  silk: () => `<path fill="#ffffff" fill-opacity=".2" d="M-4 20 Q20 10 32 30 Q44 50 68 40 L68 50 Q44 60 32 40 Q20 20 -4 30 Z"/>`,
};

/**
 * The pattern, material and print layers for a piece, inside the main shape. "" when it has none. A print draws last
 * (on top); with the pattern "graphic" the print IS the graphic, so that pattern's default glyph is left out.
 */
export function textureSvg({ pattern = null, material = null, print = null } = {}, { primary = "#808080", accent = "#c0c7d0" } = {}, place = undefined) {
  const ownPattern = print && pattern === "graphic" ? null : pattern;
  const parts = [
    PATTERN[ownPattern]?.({ p: primary, a: accent }) ?? "", MATERIAL[material]?.({ p: primary, a: accent }) ?? "",
    print ? printSvg(print, { primary, accent }, place) : "",
  ].filter(Boolean);
  return parts.length ? `<g clip-path="url(#m)">${parts.join("")}</g>` : "";
}

// ── corner badges ─────────────────────────────────────────────────────────────
/**
 * Small marks in the corners, 13px: condition (bottom right), tailored (top left), brand (bottom left), faction's
 * gear (top right, a dot in their colour), armour (top left, a shield; armour can't be tailored).
 */
export function badgesSvg({ condition = null, tailored = false, brand = false, faction = null, armor = false } = {}) {
  const out = [];
  const plate = (x, y) => `<rect x="${x}" y="${y}" width="15" height="15" rx="3" fill="#141414" stroke="#ffffff" stroke-width="1"/>`;
  if (condition === "worn") out.push(`${plate(48, 48)}<path fill="none" stroke="#c9a26b" stroke-width="1.4" stroke-linecap="round" d="M51 53 l4 -2 M52 57 l5 -2 M54 60 l4 -1.6"/>`);
  if (condition === "damaged") out.push(`${plate(48, 48)}<path fill="none" stroke="#ff9d3a" stroke-width="1.6" stroke-linejoin="round" d="M51 52 L54 56 L52 58 L56 61 M58 51 L56 55"/>`);
  if (condition === "bloodied") out.push(`${plate(48, 48)}<path fill="#d81e2c" d="M55.5 50 Q60 56 58.6 58.6 Q55.5 62 52.4 58.6 Q51 56 55.5 50 Z"/>`);
  if (armor) out.push(`${plate(1, 1)}<path fill="#c0c7d0" d="M8.5 3.5 L13 5.2 L12.6 9.6 Q11.4 13 8.5 14 Q5.6 13 4.4 9.6 L4 5.2 Z"/>`);
  else if (tailored) out.push(`${plate(1, 1)}<path fill="none" stroke="#e9edf2" stroke-width="1.2" stroke-linecap="round" d="M4 13 L13 4"/><circle cx="12" cy="5" r="1.2" fill="none" stroke="#e9edf2" stroke-width=".9"/><path fill="none" stroke="#f3c13a" stroke-width=".9" stroke-dasharray="1.4 1" d="M3.5 8 Q6 12 10 13.5"/>`);
  if (brand) out.push(`${plate(1, 48)}<path fill="#e9edf2" d="M4 52 L10 52 L13 55.5 L10 59 L4 59 Z"/><circle cx="6" cy="55.5" r="1" fill="#141414"/>`);
  if (faction) out.push(`<circle cx="56" cy="8" r="6" fill="${faction}" stroke="#ffffff" stroke-width="1.5"/>`);
  return out.join("");
}

/**
 * Where a print goes on this icon: centred in the garment's main shape (its clip "m"), sized to fit, a little below
 * the middle (a chest, not a neckline). Read from the clip path's absolute coordinates; undefined (the default chest
 * spot) when they can't be read.
 */
export function printPlace(svgText) {
  const d = /<clipPath id="m">\s*<path[^>]*\sd="([^"]+)"/.exec(String(svgText ?? ""))?.[1];
  if (!d || /[a-z]/.test(d.replace(/e-?\d/g, ""))) return undefined; // relative commands: leave the default
  const n = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
  if (xs.length < 3 || xs.length !== ys.length) return undefined;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const w = x1 - x0, h = y1 - y0;
  if (w < 10 || h < 10) return undefined;
  const size = Math.max(10, Math.min(24, w * 0.5, h * 0.55));
  const cx = (x0 + x1) / 2, cy = y0 + h * 0.54;
  return { x: Math.round((cx - size / 2) * 10) / 10, y: Math.round(Math.max(y0 + 1, Math.min(y1 - size - 1, cy - size / 2)) * 10) / 10, size: Math.round(size * 10) / 10 };
}

/** Put the texture into an icon's pattern slot and the badges on top. */
export function composeIcon(svgText, { texture = null, colors = {}, badges = null } = {}) {
  let out = String(svgText ?? "");
  const tex = texture ? textureSvg(texture, colors, texture.print ? printPlace(out) : undefined) : "";
  if (tex) out = out.includes("<!--ncsoa-pattern-->") ? out.replace("<!--ncsoa-pattern-->", tex) : out;
  const b = badges ? badgesSvg(badges) : "";
  if (b) out = out.replace(/<\/svg>\s*$/, `${b}</svg>`);
  return out;
}

/** A short stable tag for a texture and badges, for file names. */
export function iconTag({ texture = null, badges = null, state = null } = {}) {
  const t = [texture?.pattern, texture?.material, texture?.print && `p${texture.print}`, state].filter(Boolean);
  const b = badges ? [badges.condition, badges.tailored && "t", badges.brand && "b", badges.faction && String(badges.faction).replace("#", "f"), badges.armor && "a"].filter(Boolean) : [];
  return [...t, ...b].join("-");
}
