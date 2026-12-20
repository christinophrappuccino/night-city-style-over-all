/**
 * engine/garment-prints.mjs — chest prints on garment icons (GM 2026-12-13: "should we add more graphic icons so we
 * can do more graphic tees? I'm open to adding as much as you want").
 *
 * A print is a motif drawn at the front of the piece (a band tee's skull, a hoodie's lightning bolt, a tote's cat),
 * in the piece's trim colour, over its pattern and material. It shows only when the piece says so (styleData.print,
 * Style tab → Print); nothing is guessed from names, so existing items look exactly as before. With the pattern
 * "graphic", a print replaces that pattern's default glyph.
 *
 * Each drawing sits in a 20×20 box; printSvg places it at the chest of a 64×64 icon. Bold shapes on purpose: icons
 * show at 30–80px. Pure: key and colours in, SVG text out.
 */

/** Dark detail colour, as the icons' outlines. */
const K = "#0d0d0d";
const dk = (d) => `<path fill="${K}" stroke="none" d="${d}"/>`;
const line = (d, w = 1.6) => `<path fill="none" stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const ink = (d, w = 2.4) => `<path fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const circle = (cx, cy, r, fill = null) => `<circle cx="${cx}" cy="${cy}" r="${r}"${fill ? ` fill="${fill}" stroke="none"` : ""}/>`;
const fmt = (n) => Math.round(n * 100) / 100;
function star(cx, cy, R, r, n = 5, rot = -90) {
  const pts = Array.from({ length: n * 2 }, (_, i) => {
    const a = ((rot + i * (180 / n)) * Math.PI) / 180, rad = i % 2 ? r : R;
    return `${fmt(cx + rad * Math.cos(a))} ${fmt(cy + rad * Math.sin(a))}`;
  });
  return `M${pts.join(" L")} Z`;
}
function sector(cx, cy, r0, r1, from, to) {
  const p = (r, a) => `${fmt(cx + r * Math.cos((a * Math.PI) / 180))} ${fmt(cy + r * Math.sin((a * Math.PI) / 180))}`;
  return `M${p(r0, from)} L${p(r1, from)} A${r1} ${r1} 0 0 1 ${p(r1, to)} L${p(r0, to)} A${r0} ${r0} 0 0 0 ${p(r0, from)} Z`;
}

/**
 * The prints: key → { label, group, draw }. draw returns SVG in the 20×20 box: the main shape takes the print colour
 * (fill), dark details are drawn over it. Keys are stable (they're stored on items); add freely, never rename.
 */
export const PRINTS = Object.freeze({
  // ── Symbols ──
  skull: { label: "Skull", group: "Symbols", draw: () => `<path d="M10 1 C4.5 1 1.5 4.8 1.5 9.2 C1.5 12 3 13.6 4.6 14.6 L4.6 18.6 L15.4 18.6 L15.4 14.6 C17 13.6 18.5 12 18.5 9.2 C18.5 4.8 15.5 1 10 1 Z"/>${circle(6.5, 9.4, 2.5, K)}${circle(13.5, 9.4, 2.5, K)}${dk("M10 12 L8.6 14.6 L11.4 14.6 Z")}${line("M7.4 16.2 V18.6 M10 16.2 V18.6 M12.6 16.2 V18.6", 1)}` },
  crossbones: { label: "Skull and crossbones", group: "Symbols", draw: () => `<path d="M2 14 L18 19 M2 19 L18 14" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M10 0.5 C5.6 0.5 3 3.6 3 7.4 C3 9.6 4.2 10.9 5.4 11.6 L5.4 14.4 L14.6 14.4 L14.6 11.6 C15.8 10.9 17 9.6 17 7.4 C17 3.6 14.4 0.5 10 0.5 Z"/>${circle(7.2, 7.4, 2, K)}${circle(12.8, 7.4, 2, K)}${dk("M10 9.6 L9 11.4 L11 11.4 Z")}` },
  heart: { label: "Heart", group: "Symbols", draw: () => `<path d="M10 18.5 C3 12.8 0.5 9.2 0.5 6 C0.5 3 2.8 1 5.4 1 C7.4 1 9 2.2 10 4.2 C11 2.2 12.6 1 14.6 1 C17.2 1 19.5 3 19.5 6 C19.5 9.2 17 12.8 10 18.5 Z"/>` },
  brokenHeart: { label: "Broken heart", group: "Symbols", draw: () => `<path d="M10 18.5 C3 12.8 0.5 9.2 0.5 6 C0.5 3 2.8 1 5.4 1 C7.4 1 9 2.2 10 4.2 C11 2.2 12.6 1 14.6 1 C17.2 1 19.5 3 19.5 6 C19.5 9.2 17 12.8 10 18.5 Z"/>${line("M10 4.2 L8 8.4 L11.4 10.6 L9 14.8 L10 18.5", 1.8)}` },
  bolt: { label: "Lightning bolt", group: "Symbols", draw: () => `<path d="M12.5 0.5 L3 11.5 L9.2 11.5 L7 19.5 L17 7.8 L10.8 7.8 Z"/>` },
  star: { label: "Star", group: "Symbols", draw: () => `<path d="${star(10, 10.6, 9.8, 4)}"/>` },
  starburst: { label: "Starburst", group: "Symbols", draw: () => `<path d="${star(10, 10, 9.8, 5.4, 12, -90)}"/>${circle(10, 10, 3.2, K)}` },
  flame: { label: "Flame", group: "Symbols", draw: () => `<path d="M10 0.5 C12.4 5 17.4 7.4 17.4 13 C17.4 17 14.2 19.5 10 19.5 C5.8 19.5 2.6 17 2.6 13 C2.6 9.2 5.4 8 6.6 4.2 C8 7 9 8 10.2 9 C11.2 6 10.6 3.2 10 0.5 Z"/>${dk("M10 11 C11.4 13 13 14 13 15.8 C13 17.6 11.6 18.4 10 18.4 C8.4 18.4 7 17.6 7 15.8 C7 14.2 8.6 13.2 10 11 Z")}` },
  eye: { label: "Eye", group: "Symbols", draw: () => `<path d="M0.5 10 Q10 0.5 19.5 10 Q10 19.5 0.5 10 Z"/>${circle(10, 10, 4.4, K)}<circle cx="10" cy="10" r="1.8"/>` },
  smiley: { label: "Smiley", group: "Symbols", draw: () => `${circle(10, 10, 9.4)}${circle(7, 7.6, 1.5, K)}${circle(13, 7.6, 1.5, K)}${line("M5.4 11.4 Q10 16.6 14.6 11.4", 1.8)}` },
  deadSmiley: { label: "Dead smiley", group: "Symbols", draw: () => `${circle(10, 10, 9.4)}${line("M5.4 5.8 L8.4 8.8 M8.4 5.8 L5.4 8.8 M11.6 5.8 L14.6 8.8 M14.6 5.8 L11.6 8.8", 1.5)}${line("M5.6 13.6 Q7.8 12 10 13.6 Q12.2 15.2 14.4 13.6", 1.6)}` },
  crosshair: { label: "Crosshair", group: "Symbols", draw: () => `${ink("M10 1.6 A8.4 8.4 0 1 1 9.99 1.6 Z M10 0 V6 M10 14 V20 M0 10 H6 M14 10 H20", 2.2)}${circle(10, 10, 1.8)}` },
  anarchy: { label: "Anarchy", group: "Symbols", draw: () => ink("M10 1.6 A8.4 8.4 0 1 1 9.99 1.6 Z M3.4 19.6 L10 0.6 L16.6 19.6 M4 12.2 H16", 2.2) },
  peace: { label: "Peace", group: "Symbols", draw: () => ink("M10 1.6 A8.4 8.4 0 1 1 9.99 1.6 Z M10 1.6 V18.4 M10 10.4 L4.2 16.2 M10 10.4 L15.8 16.2", 2.2) },
  fist: { label: "Raised fist", group: "Symbols", draw: () => `<path d="M4.4 6.6 Q4.4 4.6 6.2 4.6 L14.2 4.6 Q16 4.6 16 6.6 L16 13 Q16 15.6 13.6 16.4 L13.6 19.6 L6.4 19.6 L6.4 16.4 Q4.4 15.6 4.4 13 Z"/>${line("M8.4 4.6 V9 M11.4 4.6 V9 M14 4.6 V9 M4.4 9 Q10 10.6 16 9 M6.4 12.4 Q9 11.2 11 12.6", 1.1)}<path d="M2.2 8.6 Q2.2 6.8 4.4 6.8 L6.4 6.8 L6.4 12 L4.4 12 Q2.2 12 2.2 10.4 Z"/>` },
  wings: { label: "Wings", group: "Symbols", draw: () => `<path d="M10 9 C7 3 3 2 0.5 2.4 C1.4 5 1.6 6.6 0.8 8.6 C2.6 8.6 3.6 9.6 3.8 11.4 C5.6 11 7.2 12 7.6 14 C8.8 13 9.6 12 10 11 C10.4 12 11.2 13 12.4 14 C12.8 12 14.4 11 16.2 11.4 C16.4 9.6 17.4 8.6 19.2 8.6 C18.4 6.6 18.6 5 19.5 2.4 C17 2 13 3 10 9 Z"/>${line("M3 4.4 Q6 6 8 9 M17 4.4 Q14 6 12 9", 1)}` },
  dagger: { label: "Dagger", group: "Symbols", draw: () => `<path d="M10 0.5 L12.2 4 L12.2 12.2 L10 14.4 L7.8 12.2 L7.8 4 Z"/><path d="M4 12.4 H16 V14.4 H4 Z M8.8 14.4 H11.2 V18.2 H8.8 Z"/>${circle(10, 19, 1.2)}${line("M10 2.6 V11.6", 0.8)}` },
  crown: { label: "Crown", group: "Symbols", draw: () => `<path d="M1 16.4 L1 4.6 L6 10 L10 1.6 L14 10 L19 4.6 L19 16.4 Z"/>${dk("M1 15 H19 V18.4 H1 Z")}${circle(1, 4.2, 1.4)}${circle(10, 1.4, 1.4)}${circle(19, 4.2, 1.4)}` },
  logoBox: { label: "Box logo", group: "Symbols", draw: () => `<path d="M0.5 5.4 H19.5 V14.6 H0.5 Z"/>${line("M3.2 8.4 H9 M3.2 11.6 H7 M11 8.4 H16.8 M11 11.6 H15", 1.6)}` },
  barcode: { label: "Barcode", group: "Symbols", draw: () => `<path d="M0.5 3 H19.5 V17 H0.5 Z"/>${dk([[2, 1.2], [4, 0.6], [5.4, 1.8], [8, 0.6], [9.4, 1.2], [11.4, 2], [14.2, 0.6], [15.6, 1.4], [17.6, 0.8]].map(([x, w]) => `M${x} 5 H${x + w} V13.6 H${x} Z`).join(" "))}` },
  glyph: { label: "Glyph (as the plain graphic pattern)", group: "Symbols", draw: () => ink("M2.6 2.4 H17.4 M10 0 V11 M4 6.6 H16 M5.4 11 L2.6 17.6 M14.6 11 L17.4 17.6 M4 13.6 H16 V20 H4 Z", 2) },

  // ── Music ──
  soundwave: { label: "Sound wave", group: "Music", draw: () => [[1, 8], [3.6, 4], [6.2, 12], [8.8, 2], [11.4, 14], [14, 6], [16.6, 10], [19.2, 4]].map(([x, h]) => `<rect x="${x - 0.9}" y="${10 - h / 2 - 2}" width="1.8" height="${h + 4}" rx=".9"/>`).join("") },
  flatline: { label: "Flatline", group: "Music", draw: () => ink("M0 11 H5 L7 5 L9.4 16 L11.6 2.6 L13.6 11 H20", 2.2) },
  cassette: { label: "Cassette", group: "Music", draw: () => `<rect x="0.5" y="3.4" width="19" height="13.2" rx="1.4"/>${dk("M3.4 6 H16.6 V11.4 H3.4 Z")}<circle cx="7" cy="8.7" r="1.7"/><circle cx="13" cy="8.7" r="1.7"/>${line("M5 16.6 L6.4 13.6 H13.6 L15 16.6", 1)}` },
  vinyl: { label: "Record", group: "Music", draw: () => `${circle(10, 10, 9.6, K)}<g fill="none" stroke="#3a3a3a" stroke-width=".6"><circle cx="10" cy="10" r="7.6"/><circle cx="10" cy="10" r="6"/></g>${circle(10, 10, 3.8)}${circle(10, 10, 0.9, K)}` },
  guitar: { label: "Guitar", group: "Music", draw: () => `<path d="M7.6 9.6 C5.6 8.4 2.6 9 1.4 11.6 C0.2 14.4 1.6 17.8 4.6 18.8 C7.4 19.8 10.4 18.4 10.8 15.6 C11 14.2 12.6 13.8 12.8 12.6 C13 11.2 11 10.6 10.2 11.2 Z"/><path d="M10 11.6 L17.2 1.8 L18.6 2.8 L11.6 12.8 Z"/>${dk("M16.4 0.6 L19.6 2.8 L18.6 4.2 L15.4 2 Z")}${circle(5.8, 14.4, 1.6, K)}${line("M3.6 15.6 L8 12.4", 0.8)}` },
  mic: { label: "Microphone", group: "Music", draw: () => `<rect x="6.2" y="0.5" width="7.6" height="11" rx="3.8"/>${line("M6.6 4 H13.4 M6.6 6.4 H13.4", 0.9)}${ink("M3.4 8.6 Q3.4 15 10 15 Q16.6 15 16.6 8.6 M10 15 V19 M6 19.4 H14", 1.8)}` },
  speaker: { label: "Speaker", group: "Music", draw: () => `<rect x="2.4" y="0.5" width="15.2" height="19" rx="1.6"/>${circle(10, 13, 4.6, K)}${circle(10, 13, 1.6)}${circle(10, 4.6, 2, K)}` },

  // ── Creatures ──
  cat: { label: "Cat", group: "Creatures", draw: () => `<path d="M2 7 L2 0.8 L7 4.4 Q10 3.4 13 4.4 L18 0.8 L18 7 Q19.8 10.6 18 14 Q15.4 19 10 19 Q4.6 19 2 14 Q0.2 10.6 2 7 Z"/><ellipse cx="6.8" cy="10" rx="1.4" ry="2.2" fill="${K}" stroke="none"/><ellipse cx="13.2" cy="10" rx="1.4" ry="2.2" fill="${K}" stroke="none"/>${dk("M8.8 13.4 H11.2 L10 14.8 Z")}${line("M1 12.6 L5 13.4 M1 15.4 L5 14.6 M19 12.6 L15 13.4 M19 15.4 L15 14.6", 0.7)}` },
  paw: { label: "Paw", group: "Creatures", draw: () => `<path d="M10 9.6 C14 9.6 17 14 16 17 C15.2 19.4 12.4 18.4 10 18.4 C7.6 18.4 4.8 19.4 4 17 C3 14 6 9.6 10 9.6 Z"/>${circle(4, 7.4, 2.3)}${circle(8, 3.6, 2.3)}${circle(12, 3.6, 2.3)}${circle(16, 7.4, 2.3)}` },
  snake: { label: "Snake", group: "Creatures", draw: () => `${ink("M3 18.4 Q16 18.4 16 13.4 Q16 9.4 10 9.4 Q4 9.4 4 5.4 Q4 1.6 12 1.6", 3.2)}${circle(14.4, 1.8, 2.6)}${circle(15.2, 1.2, 0.7, K)}${line("M17 2 L19.4 2 M18.6 1.2 L19.4 2 L18.6 2.8", 0.7)}` },
  alien: { label: "Alien", group: "Creatures", draw: () => `<path d="M10 0.5 C15.6 0.5 19 4.4 19 8.6 C19 13.4 13.6 19.5 10 19.5 C6.4 19.5 1 13.4 1 8.6 C1 4.4 4.4 0.5 10 0.5 Z"/>${dk("M3.6 7.6 Q7.4 7 8.6 11.4 Q4.6 12 3.6 7.6 Z M16.4 7.6 Q12.6 7 11.4 11.4 Q15.4 12 16.4 7.6 Z")}${line("M8.6 15.6 H11.4", 1)}` },
  ghost: { label: "Ghost", group: "Creatures", draw: () => `<path d="M2.6 19.4 L2.6 8.6 C2.6 4 5.8 0.6 10 0.6 C14.2 0.6 17.4 4 17.4 8.6 L17.4 19.4 L14.8 17.2 L12.4 19.4 L10 17.2 L7.6 19.4 L5.2 17.2 Z"/>${circle(7.4, 8.4, 1.6, K)}${circle(12.6, 8.4, 1.6, K)}<ellipse cx="10" cy="12.6" rx="1.4" ry="1.8" fill="${K}" stroke="none"/>` },
  fangs: { label: "Fangs", group: "Creatures", draw: () => `<path d="M0.5 3 Q10 0 19.5 3 L19.5 7 Q10 5 0.5 7 Z"/><path d="M3 6.4 L5.2 15 L7.4 6 Z M12.6 6 L14.8 15 L17 6.4 Z"/>${dk("M0.5 7 Q10 5 19.5 7 L19.5 8.4 Q10 6.4 0.5 8.4 Z")}${line("M8 6.2 V9.6 M10 6 V9.8 M12 6.2 V9.6", 1)}` },
  dragon: { label: "Dragon", group: "Creatures", draw: () => `<path d="M1 12 L5 7 L9 6.4 L12.4 2 L13.6 5.4 L17 4.4 L15.4 7.6 L19.4 9.4 L15 10.6 L13 14.4 L9 13 L6 16.4 L5 13.4 Z"/>${circle(12.6, 6.8, 0.9, K)}${line("M5 7.6 L3.6 4.4 M9 6.4 L8.6 3.4", 1)}${ink("M6 16.4 Q8 19.6 12 18.4", 1.6)}` },

  // ── Nature & places ──
  rose: { label: "Rose", group: "Nature and places", draw: () => `${ink("M10 11 V19.6 M10 15 Q6 13.6 4.4 15.4 M10 16.6 Q14 15 15.6 16.6", 1.8)}${circle(10, 6.6, 6)}${line("M10 6.6 m-2.4 0 a2.4 2.4 0 1 1 4.8 0 M6.4 4.8 Q10 1.2 13.6 4.8 M5.4 8.6 Q10 12.6 14.6 8.6", 1)}` },
  lotus: { label: "Lotus", group: "Nature and places", draw: () => `<path d="M10 2 Q14 8 10 15 Q6 8 10 2 Z M10 15 Q4 13 1 7 Q7 8 10 15 Z M10 15 Q16 13 19 7 Q13 8 10 15 Z M10 15 Q4 17.6 0.5 14.4 Q5 12.4 10 15 Z M10 15 Q16 17.6 19.5 14.4 Q15 12.4 10 15 Z"/>` },
  moon: { label: "Moon", group: "Nature and places", draw: () => `<path d="M12.4 0.8 C6.6 1.6 2.6 6 2.6 11 C2.6 16 6.8 19.6 11.6 19.6 C15 19.6 17.8 17.8 19.2 15 C17.8 15.6 16.4 15.8 15 15.6 C10.6 15 8 11.4 8.4 7.2 C8.6 4.6 10.2 2.2 12.4 0.8 Z"/>${circle(15.6, 4.6, 1.2)}${circle(18, 9, 0.8)}` },
  sun: { label: "Sun", group: "Nature and places", draw: () => `<path d="${star(10, 10, 9.8, 6.2, 12, -90)}"/>${circle(10, 10, 4.8, K)}${circle(10, 10, 3.4)}` },
  wave: { label: "Wave", group: "Nature and places", draw: () => `<path d="M0.5 19.5 L0.5 12 Q3 6 8.6 4.6 Q14.6 3.4 17.6 7.6 Q13.6 6.6 12 9.6 Q15.4 9 16 12 Q12.4 10.6 10.6 14 Q9.6 16.6 12.6 17.4 Q16 18 19.5 16 L19.5 19.5 Z"/>${line("M4 11 Q7 7.6 11.4 7.6", 1)}` },
  mushroomCloud: { label: "Mushroom cloud", group: "Nature and places", draw: () => `<path d="M3 8.6 C1 8.6 0.5 6.4 1.8 5.2 C1.6 2.6 4.4 1.2 6.4 2.4 C7.6 0.4 12.4 0.4 13.6 2.4 C15.6 1.2 18.4 2.6 18.2 5.2 C19.5 6.4 19 8.6 17 8.6 Z M8 8.4 L12 8.4 L12.6 16.4 L7.4 16.4 Z M2 19.6 Q2 16 7 16 L13 16 Q18 16 18 19.6 Z"/>${line("M5 6 Q10 8 15 6", 1)}` },
  skyline: { label: "Skyline", group: "Nature and places", draw: () => `<path d="M0.5 19.5 V11 H3.4 V7 H6 V13 H7.6 V2.4 L9.6 0.6 L11.6 2.4 V10 H13.4 V5 H16.6 V12 H19.5 V19.5 Z"/>${dk("M8.6 4 H10.6 V5.4 H8.6 Z M8.6 7.4 H10.6 V8.8 H8.6 Z M14.2 7 H15.8 V8.4 H14.2 Z M4.2 9 H5.2 V10.4 H4.2 Z M1.6 13 H2.6 V14.4 H1.6 Z")}` },
  roadSign: { label: "Road sign", group: "Nature and places", draw: () => `<path d="M3 1 H17 Q17.6 7 19.4 9.6 Q17.6 16 10 19.6 Q2.4 16 0.6 9.6 Q2.4 7 3 1 Z"/>${line("M6 6 H14 M10 6 V15", 1.8)}` },
  tv: { label: "TV screen", group: "Nature and places", draw: () => `${line("M6 0.6 L10 4.4 L14 0.6", 1.2)}<rect x="0.5" y="4.4" width="19" height="14.4" rx="2"/>${dk("M2.6 6.6 H17.4 V16.6 H2.6 Z")}<g stroke="none">${["#e8e8e8", "#f2c400", "#2bf3ff", "#4fd84f", "#ff2bd6", "#d81e2c"].map((c, i) => `<rect x="${3 + i * 2.4}" y="7" width="2.4" height="9.2" fill="${c}" fill-opacity=".85"/>`).join("")}</g>` },
  lantern: { label: "Paper lantern", group: "Nature and places", draw: () => `${line("M10 0 V2", 1.2)}<path d="M6 2 H14 V3.6 H6 Z M6 16.4 H14 V18 H6 Z"/><ellipse cx="10" cy="10" rx="8.4" ry="6.8"/>${line("M10 3.2 V16.8 M6 3.6 Q3 10 6 16.4 M14 3.6 Q17 10 14 16.4", 0.9)}${line("M10 18 V20", 1.2)}` },
  hazardSign: { label: "Warning sign", group: "Nature and places", draw: () => `<path d="M10 0.8 L19.6 18.6 H0.4 Z"/>${dk("M8.8 6 H11.2 L10.8 13 H9.2 Z")}${circle(10, 15.6, 1.3, K)}` },
  radiation: { label: "Radiation", group: "Nature and places", draw: () => `${circle(10, 10, 9.6)}<g fill="${K}" stroke="none"><path d="${sector(10, 10, 2.8, 8.4, -120, -60)}"/><path d="${sector(10, 10, 2.8, 8.4, 0, 60)}"/><path d="${sector(10, 10, 2.8, 8.4, 120, 180)}"/></g>${circle(10, 10, 1.6, K)}` },
  arrow: { label: "Exit arrow", group: "Nature and places", draw: () => `<path d="M0.5 7.4 H11 V2.4 L19.6 10 L11 17.6 V12.6 H0.5 Z"/>` },
});

/** Print keys, for validation and pickers (constants.GARMENT_PRINTS mirrors this). */
export const PRINT_KEYS = Object.freeze(Object.keys(PRINTS));

// ── colour: the print must read against the garment ──────────────────────────
function lum(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? "").trim());
  if (!m) return 0.5;
  const n = parseInt(m[1], 16);
  const ch = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}
/** The print's colour: the trim colour, unless it would vanish on the main colour (then near-white or near-black). */
export function printColor(primary, accent) {
  const lp = lum(primary), la = lum(accent);
  const contrast = (Math.max(lp, la) + 0.05) / (Math.min(lp, la) + 0.05);
  if (contrast >= 1.9) return accent;
  return lp < 0.35 ? "#f2f2f2" : "#141414";
}

/** A print placed at the chest of a 64×64 icon (inside the garment's clip, as textures are). "" for an unknown key. */
export function printSvg(key, { primary = "#808080", accent = "#c0c7d0" } = {}, { x = 20, y = 22, size = 24 } = {}) {
  const p = PRINTS[key];
  if (!p) return "";
  const c = printColor(primary, accent);
  const s = fmt(size / 20);
  // A dark print's details are knocked out in the garment's colour (as a real screen print), or they'd vanish.
  const art = lum(c) < 0.12 ? p.draw().replaceAll(`"${K}"`, `"${primary}"`) : p.draw();
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}" color="${c}" stroke="${K}" stroke-width=".9" stroke-linejoin="round">${art}</g>`;
}

/** A print on its own (for pickers): a small standalone SVG on a dark tile, as a data URI. */
export function printPreviewUri(key, { primary = "#2a2a33", accent = "#f2c400" } = {}) {
  const p = PRINTS[key];
  if (!p) return "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 26 26"><rect x="-3" y="-3" width="26" height="26" rx="3" fill="${primary}"/>${printSvg(key, { primary, accent }, { x: 0, y: 0, size: 20 })}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
