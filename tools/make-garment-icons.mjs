/**
 * tools/make-garment-icons.mjs — draws the garment icons, both looks, from one set of shapes (GM 2026-11-12: "I kind
 * of like both... could we have it be a GM toggle? And make as many as you can").
 *
 *   node tools/make-garment-icons.mjs        → icons/garments/<kind>.svg (flat) + icons/garments-detailed/<kind>.svg
 *
 * Colours are sentinels the module swaps per item (services/icon-color.mjs → recolorSvgText):
 *   #FF00FF main · #00FFFF trim · #FFFF00 shade (main, darker) · #00FF00 light (main, lighter).
 * Fixed colours: #141414 dark (gaps, insides), #C0C7D0 metal (buttons, buckles, zips), #E9EDF2 white (sclera, glare).
 * Flat: fills with a white outline (the original look). Detailed: dark outline, a shadow side, seams, stitching,
 * rivets and a light edge. 64×64 viewBox.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VARIANT_ICONS } from "./garment-icon-variants.mjs";
import { MORE_ICONS } from "./garment-icon-more.mjs";
import { CYBER_ICONS } from "./garment-icon-cyber.mjs";
import { GARMENT_STATES } from "../scripts/engine/garment-color.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = { flat: path.join(here, "..", "icons", "garments"), detailed: path.join(here, "..", "icons", "garments-detailed") };
const C = { main: "#FF00FF", trim: "#00FFFF", shade: "#FFFF00", light: "#00FF00", dark: "#141414", metal: "#C0C7D0", white: "#E9EDF2", line: "#0D0D0D" };
const circle = (cx, cy, r) => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
const ring = (cx, cy, r, r2) => `${circle(cx, cy, r)} ${circle(cx, cy, r2)}`;

// Each icon: fills (dark, main, trim, white, metal), cords (stroked lines in a colour), and detailed-only layers:
// shade (fill, clipped to main), seam (dark lines), stitch (dashed trim lines), light (light edge), dots (metal rivets).
const ICONS = {
  // ── tops ──
  tee: {
    main: ["M22 6 L12 10 L4 22 L12 27 L16 22 L16 58 L48 58 L48 22 L52 27 L60 22 L52 10 L42 6 Q32 14 22 6 Z"],
    trim: ["M22 6 Q32 15 42 6 L40.5 5 Q32 11.5 23.5 5 Z", "M4 22 L12 27 L13 24.6 L5.4 19.8 Z M60 22 L52 27 L51 24.6 L58.6 19.8 Z"],
    shade: ["M33 12 L42 6 L52 10 L60 22 L52 27 L48 22 L48 58 L37 58 Z"],
    seam: ["M16 22 L16 30 M48 22 L48 30", "M16 54 L48 54"], light: ["M19 16 L19 50"],
  },
  tank: {
    main: ["M21 4 L26 4 Q27 17 32 17 Q37 17 38 4 L43 4 Q44 18 48 22 L48 58 L16 58 L16 22 Q20 18 21 4 Z"],
    trim: ["M16 54 L48 54 L48 58 L16 58 Z"],
    shade: ["M37 14 Q38 9 38 4 L43 4 Q44 18 48 22 L48 58 L38 58 Z"],
    stitch: ["M26.5 6 Q27.5 18.5 32 18.8 Q36.5 18.5 37.5 6"], light: ["M19 25 L19 50"],
  },
  shirt: {
    dark: ["M30 14 L34 14 L34 58 L30 58 Z"],
    main: ["M22 6 L12 10 L6 40 L13 42 L16 26 L16 58 L48 58 L48 26 L51 42 L58 40 L52 10 L42 6 L33 15 L31 15 Z"],
    trim: ["M22 6 L31.5 15 L27 19 L20 9 Z M42 6 L32.5 15 L37 19 L44 9 Z", "M6 40 L13 42 L12.4 45 L5.6 43 Z M58 40 L51 42 L51.6 45 L58.4 43 Z"],
    shade: ["M33 15 L42 6 L52 10 L58 40 L51 42 L48 26 L48 58 L37 58 Z"],
    seam: ["M32 16 L32 58", "M20 27 L27 27 L27 34 L20 34 Z"], dots: [[32, 22, 1.1], [32, 30, 1.1], [32, 38, 1.1], [32, 46, 1.1], [32, 54, 1.1]], light: ["M10 18 L7.5 38"],
  },
  hoodie: {
    main: ["M20 12 L10 16 L4 40 L12 42 L16 30 L16 56 L48 56 L48 30 L52 42 L60 40 L54 16 L44 12 Q44 2 32 2 Q20 2 20 12 Z"],
    trim: ["M24 12 Q32 20 40 12 Q40 6 32 6 Q24 6 24 12 Z", "M24 42 L40 42 L42 52 L22 52 Z"],
    dark: [],
    shade: ["M33 3 Q44 3 44 12 L54 16 L60 40 L52 42 L48 30 L48 56 L36 56 Z"],
    cord: [{ d: "M29 17 L28 28 M35 17 L36 28", c: "white", w: 1.3 }],
    seam: ["M16 50 L48 50", "M32 42 L32 52"], light: ["M8 22 L5.5 38"],
  },
  bodysuit: {
    main: ["M22 4 L12 8 L8 30 L14 32 L17 20 L17 40 L20 60 L30 60 L32 46 L34 60 L44 60 L47 40 L47 20 L50 32 L56 30 L52 8 L42 4 Q32 10 22 4 Z"],
    trim: ["M22 4 Q32 11 42 4 L40.5 3.2 Q32 8 23.5 3.2 Z", "M17 38 L47 38 L47 41 L17 41 Z"],
    shade: ["M33 9 L42 4 L52 8 L56 30 L50 32 L47 20 L47 40 L44 60 L36 60 Z"],
    metal: ["M31.2 8 L32.8 8 L32.8 37 L31.2 37 Z"], seam: ["M32 41 L32 46"], light: ["M11 12 L9 28 M19 44 L21 58"],
  },
  harness: {
    main: ["M19 4 L25 4 L25 60 L19 60 Z M39 4 L45 4 L45 60 L39 60 Z", "M14 27 L50 27 L50 33 L14 33 Z"],
    trim: ["M17 44 L47 44 L47 48 L17 48 Z"],
    metal: [ring(22, 30, 4, 2.2), ring(42, 30, 4, 2.2)],
    stitch: ["M20.5 6 L20.5 26 M23.5 6 L23.5 26 M40.5 6 L40.5 26 M43.5 6 L43.5 26 M20.5 34 L20.5 58 M43.5 34 L43.5 58"],
  },
  vest: {
    dark: ["M30 24 L34 24 L34 58 L30 58 Z"],
    main: ["M20 6 L26 6 Q28 22 31 26 L31 58 L14 58 L14 24 Q18 18 20 6 Z", "M44 6 L38 6 Q36 22 33 26 L33 58 L50 58 L50 24 Q46 18 44 6 Z"],
    trim: ["M18 40 L26 40 L26 43 L18 43 Z M38 40 L46 40 L46 43 L38 43 Z", "M14 55 L31 55 L31 58 L14 58 Z M33 55 L50 55 L50 58 L33 58 Z"],
    shade: ["M44 6 L38 6 Q36 22 33 26 L33 58 L50 58 L50 24 Q46 18 44 6 Z"],
    dots: [[29, 32, 1.1], [29, 40, 1.1], [29, 48, 1.1]], seam: ["M20 8 Q22 20 16 26"], light: ["M16 28 L16 52"],
  },
  // ── outerwear ──
  jacket: {
    dark: ["M29 18 L35 18 L35 58 L29 58 Z"],
    main: ["M22 8 L10 13 L4 44 L12 46 L16 30 L16 58 L30 58 L30 18 Z", "M42 8 L54 13 L60 44 L52 46 L48 30 L48 58 L34 58 L34 18 Z"],
    trim: ["M22 8 L30 18 L26 22 L18 12 Z M42 8 L34 18 L38 22 L46 12 Z", "M4 44 L12 46 L12.6 43 L4.6 41 Z M60 44 L52 46 L51.4 43 L59.4 41 Z M16 54 L30 54 L30 58 L16 58 Z M34 54 L48 54 L48 58 L34 58 Z"],
    shade: ["M42 8 L54 13 L60 44 L52 46 L48 30 L48 58 L34 58 L34 18 Z"],
    metal: ["M29.4 20 L30.6 20 L30.6 54 L29.4 54 Z"],
    seam: ["M19 42 L25 40 M45 40 L39 42", "M22 9 L13 30 M42 9 L51 30"], light: ["M11 15 L6 41 M17 32 L17 52"],
  },
  coat: {
    dark: ["M31 16 L33 16 L33 60 L31 60 Z"],
    main: ["M22 6 L10 11 L5 46 L12 48 L16 30 L15 60 L31 60 L31 16 Z", "M42 6 L54 11 L59 46 L52 48 L48 30 L49 60 L33 60 L33 16 Z"],
    trim: ["M22 6 L31 16 L27 26 L18 10 Z M42 6 L33 16 L37 26 L46 10 Z", "M15 36 L49 36 L49 40 L15 40 Z"],
    shade: ["M42 6 L54 11 L59 46 L52 48 L48 30 L49 60 L33 60 L33 16 Z"],
    metal: ["M29 35 L35 35 L35 41 L29 41 Z M30.5 36.5 L33.5 36.5 L33.5 39.5 L30.5 39.5 Z"],
    dots: [[27, 30, 1.2], [37, 30, 1.2], [27, 48, 1.2], [37, 48, 1.2]], seam: ["M23 42 L23 58 M41 42 L41 58"], light: ["M10 14 L6 44 M17 42 L16.5 58"],
  },
  cloak: {
    main: ["M32 6 Q20 8 18 14 L6 58 L58 58 L46 14 Q44 8 32 6 Z"],
    trim: ["M6 58 L58 58 L58 61 L6 61 Z", "M22 10 Q32 19 42 10 Q32 14 22 10 Z"],
    shade: ["M33 12 L46 14 L58 58 L37 58 Z"],
    metal: [circle(32, 15, 2.6)], seam: ["M24 20 L17 56 M32 19 L32 57 M40 20 L47 56"], light: ["M18 18 L8 54"],
  },
  cape: {
    main: ["M32 8 Q18 9 14 16 L8 46 Q32 52 56 46 L50 16 Q46 9 32 8 Z"],
    trim: ["M21 10 Q32 17 43 10 L45 14 Q32 21 19 14 Z"],
    shade: ["M33 16 L46 14 L56 46 Q46 49 36 50 Z"],
    metal: [circle(32, 18, 2.4)], seam: ["M22 20 L16 47 M32 22 L32 50 M42 20 L48 47"], light: ["M15 19 L10 43"],
  },
  // ── legwear ──
  pants: {
    main: ["M16 6 L48 6 L52 60 L38 60 L32 22 L26 60 L12 60 Z"],
    trim: ["M16 6 L48 6 L48 12 L16 12 Z"],
    shade: ["M32 22 L38 60 L44 60 L41 20 Q36 16 32 22 Z", "M48 12 L52 60 L46 60 Z"],
    stitch: ["M17 9 L47 9 M17 14 Q22 22 30 14 M47 14 Q42 22 34 14 M32 13 L32 21 M15 20 L13 58 M49 20 L51 58"],
    metal: [circle(32, 9, 1.3)], seam: ["M21 5 L21 13 M31 5 L31 13 M41 5 L41 13"],
  },
  leggings: {
    main: ["M18 6 L46 6 L46 20 L42 60 L34 60 L32 26 L30 60 L22 60 L18 20 Z"],
    trim: ["M18 6 L46 6 L46 10 L18 10 Z", "M19 12 L21.5 12 L24.5 60 L22 60 Z"],
    shade: ["M32 26 L34 60 L38 60 L39 22 Z", "M46 12 L46 20 L42 60 L40 60 Z"],
    seam: ["M32 11 L32 26"], light: ["M27 14 L25.5 56"],
  },
  shorts: {
    main: ["M14 8 L50 8 L54 40 L36 42 L32 24 L28 42 L10 40 Z"],
    trim: ["M14 8 L50 8 L50 14 L14 14 Z"],
    shade: ["M32 24 L36 42 L44 41 L40 20 Z", "M50 14 L54 40 L48 41 Z"],
    stitch: ["M11 36 L28 38 M36 38 L53 36", "M15 11 L49 11"], seam: ["M32 14 L32 24"],
  },
  skirt: {
    main: ["M20 8 L44 8 L54 50 L10 50 Z"],
    trim: ["M20 8 L44 8 L45 13 L19 13 Z"],
    shade: ["M38 13 L45 13 L54 50 L42 50 Z"],
    seam: ["M26 14 L22 50 M32 14 L32 50 M38 14 L42 50"], stitch: ["M11 47 L53 47"], light: ["M19 16 L13 47"],
  },
  kilt: {
    main: ["M18 10 L46 10 L52 46 L12 46 Z"],
    trim: ["M18 10 L46 10 L46.6 14 L17.4 14 Z", "M14.4 24 L49.6 24 L50.2 28 L13.8 28 Z", "M24 14 L27 14 L24 46 L21 46 Z M39 14 L42 14 L44 46 L41 46 Z"],
    shade: ["M36 14 L46.6 14 L52 46 L40 46 Z"],
    seam: ["M30 14 L29 46 M34 14 L35 46"], metal: ["M44 33 L46 33 L47 40 L45 40 Z"],
  },
  socks: {
    main: ["M16 6 L28 6 L28 40 L36 46 Q40 52 34 56 L14 56 Q9 56 11 50 L16 44 Z"],
    trim: ["M16 6 L28 6 L28 12 L16 12 Z", "M11 50 L16 44 L19.5 48.5 L14.5 55.8 Q9 56 11 50 Z", "M34 56 Q40 52 36 46 L32 49 Q35 53 30 56 Z"],
    shade: ["M24 12 L28 12 L28 40 L36 46 L30 50 L24 42 Z"],
    stitch: ["M17 9 L27 9"], seam: ["M16 16 L28 16 M16 20 L28 20"],
  },
  // ── footwear ──
  shoes: {
    main: ["M6 42 Q8 31 18 31 L27 33 Q40 37 52 41 Q60 43 60 48 L6 48 Z"],
    trim: ["M4 48 L60 48 L60 54 L4 54 Z", "M30 41 Q40 40 52 46 L44 47 Q38 43 30 43 Z"],
    shade: ["M36 38 Q46 41 52 41 Q60 43 60 48 L40 48 Z"],
    cord: [{ d: "M22 34 L26 39 M26 34.5 L30 40 M30 35.5 L34 41", c: "white", w: 1.3 }],
    seam: ["M6 44 L58 46"], light: ["M10 37 Q12 33 18 33"],
  },
  boots: {
    main: ["M14 6 L30 6 L30 40 L54 46 L56 56 L10 56 L12 34 Z"],
    trim: ["M10 56 L56 56 L56 60 L10 60 Z", "M14 14 L30 14 L30 18 L14 18 Z"],
    shade: ["M30 40 L54 46 L56 56 L36 56 Q34 47 30 44 Z"],
    cord: [{ d: "M19 21 L26 24 M26 21 L19 24 M19 27 L26 30 M26 27 L19 30 M19 33 L26 36 M26 33 L19 36", c: "white", w: 1.2 }],
    dots: [[18.5, 21, 0.9], [26.5, 21, 0.9], [18.5, 27, 0.9], [26.5, 27, 0.9]], seam: ["M14 58 L18 58 M22 58 L26 58 M30 58 L34 58 M38 58 L42 58 M46 58 L50 58"],
    light: ["M16 9 L15 32 M40 45 Q47 46 52 49"],
  },
  // ── head and face ──
  hat: {
    main: ["M18 34 Q18 14 32 14 Q46 14 46 34 Z", "M4 36 Q32 28 60 36 Q32 44 4 36 Z"],
    trim: ["M18 29 L46 29 L46 34 L18 34 Z"],
    shade: ["M33 14 Q46 14 46 34 L36 34 Z"],
    seam: ["M32 16 L32 24 M26 18 Q32 22 38 18"], light: ["M21 28 Q21 19 27 16"],
  },
  hood: {
    dark: ["M20 46 Q20 22 32 20 Q44 22 44 46 Z"],
    main: ["M13 42 Q11 8 32 6 Q53 8 51 42 L44 46 Q44 22 32 20 Q20 22 20 46 Z"],
    trim: ["M13 42 L20 46 L20 50 L13 46 Z M51 42 L44 46 L44 50 L51 46 Z"],
    shade: ["M33 6 Q53 8 51 42 L44 46 Q44 26 37 21 Z"],
    seam: ["M32 6 L32 20"], cord: [{ d: "M24 48 L23 58 M40 48 L41 58", c: "white", w: 1.3 }], light: ["M15 36 Q14 14 26 9"],
  },
  glasses: {
    main: ["M8 26 L28 26 L26 40 L10 40 Z M36 26 L56 26 L54 40 L38 40 Z"],
    trim: ["M28 28 L36 28 L36 31 L28 31 Z", "M8 26 L3 23 L3 26.5 L8 29 Z M56 26 L61 23 L61 26.5 L56 29 Z"],
    shade: ["M8 34 L27 34 L26 40 L10 40 Z M36 34 L55 34 L54 40 L38 40 Z"],
    cord: [{ d: "M12 29 L16 33 M40 29 L44 33", c: "white", w: 1.3 }],
  },
  mirrorshades: {
    main: ["M6 24 Q32 18 58 24 L56 36 Q46 42 34 36 L32 34 L30 36 Q18 42 8 36 Z"],
    trim: ["M6 24 Q32 18 58 24 L58 27.5 Q32 21.5 6 27.5 Z"],
    shade: ["M7 31 Q20 34 30 31 L30 36 Q18 42 8 36 Z M34 31 Q44 34 57 31 L56 36 Q46 42 34 36 Z"],
    cord: [{ d: "M13 29 L23 27 M41 27 L51 29", c: "white", w: 1.4 }],
  },
  contacts: {
    order: ["white", "main", "trim", "dark"],
    white: ["M4 32 Q32 8 60 32 Q32 56 4 32 Z"],
    main: [circle(32, 32, 11)],
    dark: [circle(32, 32, 4.5)],
    trim: [ring(32, 32, 11, 9.4)],
    cord: [{ d: "M4 32 Q32 8 60 32 Q32 56 4 32", c: "dark", w: 1.5 }, { d: "M28 27 L30 25", c: "white", w: 1.6 }],
  },
  mask: {
    main: ["M10 26 Q32 20 54 26 L50 46 Q32 58 14 46 Z"],
    trim: ["M10 28 L3 26 L3 30 L10 32 Z M54 28 L61 26 L61 30 L54 32 Z", "M22 39 L42 39 L42 44 L22 44 Z"],
    shade: ["M33 23 Q44 23 54 26 L50 46 Q42 52 34 53 Z"],
    seam: ["M26 39 L26 44 M30 39 L30 44 M34 39 L34 44 M38 39 L38 44"], light: ["M13 29 L16 44"],
  },
  veil: {
    main: ["M14 12 Q32 6 50 12 L56 54 Q32 60 8 54 Z"],
    trim: ["M14 12 Q32 6 50 12 L50 16 Q32 10 14 16 Z"],
    shade: ["M36 14 L50 16 L56 54 Q46 57 38 57 Z"],
    seam: ["M14 22 L52 26 M12 32 L54 36 M10 42 L55 46 M20 16 L16 56 M30 14 L28 58 M40 15 L42 58 M48 17 L52 56"],
  },
  respirator: {
    main: ["M18 22 Q32 14 46 22 L46 40 Q32 50 18 40 Z"],
    trim: [circle(13, 38, 7), circle(51, 38, 7)],
    metal: [ring(13, 38, 7, 5), ring(51, 38, 7, 5)],
    shade: ["M33 17 Q40 18 46 22 L46 40 Q40 45 34 46 Z"],
    seam: ["M26 30 L38 30 M26 34 L38 34 M26 38 L38 38"], cord: [{ d: "M18 24 L6 18 M46 24 L58 18", c: "dark", w: 2.5 }],
  },
  makeup: {
    trim: ["M24 30 L40 30 L40 58 L24 58 Z"],
    main: ["M27 30 L27 16 L37 9 L37 30 Z"],
    metal: ["M24 30 L40 30 L40 35 L24 35 Z"],
    shade: ["M33 12 L37 9 L37 30 L33 30 Z"],
    light: ["M29 17 L29 28", "M26 38 L26 55"],
  },
  // ── hands and wrists ──
  gloves: {
    main: ["M16 60 L16 30 L14 14 Q14 10 18 10 Q21 10 21 14 L22 26 L23 8 Q23 4 27 4 Q31 4 31 8 L31 26 L33 8 Q33 4 37 4 Q41 4 41 8 L40 28 L44 20 Q46 16 50 18 Q53 20 51 24 L42 46 L42 60 Z"],
    trim: ["M16 52 L42 52 L42 60 L16 60 Z"],
    shade: ["M33 8 Q33 4 37 4 Q41 4 41 8 L40 28 L44 20 Q46 16 50 18 Q53 20 51 24 L42 46 L42 52 L34 52 Z"],
    seam: ["M22 26 L22 36 M31 26 L31 36"], dots: [[20, 56, 1], [38, 56, 1]], light: ["M18 16 L19 48"],
  },
  wristband: {
    main: ["M12 24 Q32 16 52 24 L52 40 Q32 32 12 40 Z"],
    trim: ["M12 30 Q32 22 52 30 L52 34 Q32 26 12 34 Z"],
    shade: ["M36 21 Q45 21 52 24 L52 40 Q44 36 36 35 Z"],
    dots: [[18, 27, 1.4], [26, 25, 1.4], [38, 25, 1.4], [46, 27, 1.4], [18, 37, 1.4], [46, 37, 1.4]],
  },
  watch: {
    order: ["main", "metal", "white", "trim"],
    main: ["M25 4 L39 4 L39 60 L25 60 Z"],
    metal: [circle(32, 32, 13)],
    white: [circle(32, 32, 10)],
    trim: [ring(32, 32, 10, 8.8)],
    shade: ["M33 4 L39 4 L39 60 L33 60 Z"],
    cord: [{ d: "M32 32 L32 25 M32 32 L37 34", c: "dark", w: 1.6 }], seam: ["M25 12 L39 12 M25 52 L39 52"],
  },
  ring: {
    main: [`${circle(32, 40, 17)} ${circle(32, 40, 12)}`],
    trim: ["M32 8 L41 16 L32 26 L23 16 Z"],
    shade: ["M32 23 Q49 23 49 40 Q49 57 32 57 L32 52 Q44 52 44 40 Q44 28 32 28 Z"],
    cord: [{ d: "M27 14 L31 11", c: "white", w: 1.4 }], light: ["M18 34 Q18 28 23 25"],
  },
  nails: {
    trim: ["M26 8 L38 8 L38 26 L26 26 Z"],
    main: ["M20 26 L44 26 L47 58 L17 58 Z"],
    shade: ["M36 26 L44 26 L47 58 L38 58 Z"],
    seam: ["M26 14 L38 14"], light: ["M23 30 L21 54"],
  },
  // ── neck ──
  necklace: {
    cord: [{ d: "M12 6 Q32 46 52 6", c: "metal", w: 2.6 }],
    main: ["M32 38 L40 48 L32 60 L24 48 Z"],
    trim: ["M32 42 L36 48 L32 54 L28 48 Z"],
    shade: ["M32 38 L40 48 L32 60 Z"],
  },
  choker: {
    main: ["M10 22 Q32 34 54 22 L54 29 Q32 41 10 29 Z"],
    trim: [circle(32, 41, 4.5)],
    shade: ["M36 31 Q46 28 54 22 L54 29 Q46 34 36 37 Z"],
    dots: [[16, 27, 1.2], [22, 30.5, 1.2], [42, 30.5, 1.2], [48, 27, 1.2]],
  },
  chain: {
    cord: [{ d: `${circle(14, 20, 6)} ${circle(24, 30, 6)} ${circle(34, 40, 6)} ${circle(44, 50, 6)}`, c: "main", w: 3.4 }, { d: `${circle(19, 25, 5)} ${circle(29, 35, 5)} ${circle(39, 45, 5)}`, c: "trim", w: 3 }],
  },
  tie: {
    main: ["M28 14 L36 14 L41 46 L32 58 L23 46 Z"],
    trim: ["M26 6 L38 6 L36 14 L28 14 Z"],
    shade: ["M32 14 L36 14 L41 46 L32 58 Z"],
    stitch: ["M27 24 L37 20 M26 34 L39 29 M25 44 L40 38"],
  },
  scarf: {
    main: ["M10 14 Q32 26 54 14 L54 24 Q32 36 10 24 Z", "M37 26 L46 26 L48 56 L37 56 Z"],
    trim: ["M37 50 L48 50 L48 54 L37 54 Z", "M10 18 Q32 30 54 18 L54 20 Q32 32 10 20 Z"],
    shade: ["M42 26 L46 26 L48 56 L42 56 Z", "M36 28 Q46 26 54 20 L54 24 Q46 30 36 32 Z"],
    seam: ["M38 56 L38 60 M41 56 L41 60 M44 56 L44 60 M47 56 L47 60"],
  },
  // ── pins and marks ──
  pin: {
    order: ["metal", "main", "trim"],
    metal: ["M31 40 L33 40 L33 58 L31 58 Z"],
    main: [circle(32, 26, 15)],
    trim: [circle(32, 26, 8)],
    shade: ["M32 11 Q47 11 47 26 Q47 41 32 41 Z"],
    cord: [{ d: "M24 18 L27 15", c: "white", w: 1.5 }],
  },
  badge: {
    main: ["M32 6 L52 14 L48 40 Q42 52 32 58 Q22 52 16 40 L12 14 Z"],
    trim: ["M32 20 L35 28 L44 28 L37 33 L40 42 L32 37 L24 42 L27 33 L20 28 L29 28 Z"],
    shade: ["M32 6 L52 14 L48 40 Q42 52 32 58 Z"],
    seam: ["M32 10 L48 16 L45 38 Q40 48 32 53 Q24 48 19 38 L16 16 Z"],
  },
  patch: {
    main: ["M8 18 Q8 14 12 14 L52 14 Q56 14 56 18 L56 46 Q56 50 52 50 L12 50 Q8 50 8 46 Z"],
    trim: [circle(32, 32, 10)],
    shade: ["M32 14 L52 14 Q56 14 56 18 L56 46 Q56 50 52 50 L32 50 Z"],
    stitch: ["M12 18 L52 18 L52 46 L12 46 Z"], cord: [{ d: "M28 30 L32 34 L37 27", c: "white", w: 2 }],
  },
  charm: {
    metal: [ring(32, 9, 5, 3)],
    cord: [{ d: "M32 14 L32 22", c: "metal", w: 2 }],
    main: ["M32 58 Q8 42 14 30 Q20 20 32 30 Q44 20 50 30 Q56 42 32 58 Z"],
    trim: [circle(40, 36, 3)],
    shade: ["M32 30 Q44 20 50 30 Q56 42 32 58 Z"],
  },
  // ── waist ──
  belt: {
    main: ["M2 26 L62 26 L62 38 L2 38 Z"],
    metal: ["M22 22 L40 22 L40 42 L22 42 Z M25 25 L37 25 L37 39 L25 39 Z"],
    trim: ["M44 29 L58 29 L58 35 L44 35 Z"],
    shade: ["M2 33 L62 33 L62 38 L2 38 Z"],
    dots: [[47, 32, 1.1], [52, 32, 1.1], [57, 32, 1.1]], stitch: ["M4 28.5 L20 28.5 M4 35.5 L20 35.5"],
  },
  sash: {
    main: ["M8 6 L20 6 L58 48 L58 60 L48 60 L8 16 Z"],
    trim: ["M42 44 L54 44 L54 56 L42 56 Z"],
    shade: ["M14 6 L20 6 L58 48 L58 54 Z"],
    seam: ["M12 10 L50 52"],
  },
  holster: {
    order: ["main", "trim", "dark", "metal"],
    dark:["M24 2 L36 2 L36 10 L24 10 Z"],
    main: ["M22 8 L40 8 L42 30 L34 58 L24 58 L20 30 Z"],
    trim: ["M14 14 L50 14 L50 20 L14 20 Z"],
    shade: ["M32 8 L40 8 L42 30 L34 58 L30 58 Z"],
    metal: [circle(32, 17, 1.8)], stitch: ["M23 22 L25 54 M39 22 L35 54"],
  },
  // ── carry ──
  bag: {
    cord: [{ d: "M12 28 Q32 -4 52 28", c: "trim", w: 3 }],
    main: ["M10 26 L54 26 L54 58 L10 58 Z"],
    trim: ["M10 26 L54 26 L54 40 Q32 47 10 40 Z"],
    shade: ["M38 26 L54 26 L54 58 L38 58 Z"],
    metal: ["M29 41 L35 41 L35 47 L29 47 Z"], stitch: ["M13 55 L51 55"],
  },
  backpack: {
    main: ["M14 14 Q14 6 32 6 Q50 6 50 14 L50 58 L14 58 Z"],
    trim: ["M19 34 L45 34 L45 54 L19 54 Z", "M24 2 Q32 -1 40 2 L40 6 L24 6 Z"],
    shade: ["M34 6 Q50 6 50 14 L50 58 L38 58 Z"],
    metal: ["M21 38 L43 38 L43 39.6 L21 39.6 Z", circle(43, 39, 1.6)], seam: ["M14 22 Q32 26 50 22"], light: ["M17 16 L17 54"],
  },
  // ── chrome ──
  implantCover: {
    main: ["M32 6 L54 18 L54 46 L32 58 L10 46 L10 18 Z"],
    trim: ["M32 16 L45 23 L45 41 L32 48 L19 41 L19 23 Z"],
    shade: ["M32 6 L54 18 L54 46 L32 58 Z"],
    dots: [[32, 10, 1.3], [50, 20, 1.3], [50, 44, 1.3], [32, 54, 1.3], [14, 44, 1.3], [14, 20, 1.3]],
    seam: ["M24 30 L30 30 L32 32 L40 32 M24 36 L28 36 L30 38 L40 38"],
  },
};

function svg(def, look) {
  const det = look === "detailed";
  const sw = det ? 1.5 : 2;
  const stroke = det ? C.line : "#ffffff";
  const fill = (ds, color) => (ds ?? []).filter(Boolean).map((d) => `<path fill="${color}" fill-rule="evenodd" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round" d="${d}"/>`).join("");
  const lines = (ds, color, w, dash) => (ds ?? []).map((d) => `<path fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ""} d="${d}"/>`).join("");
  // Cords get a thin dark edge underneath, so a silver chain or white laces still show on a light panel.
  const cords = (def.cord ?? []).map((c) => `${c.c === "dark" ? "" : `<path fill="none" stroke="${C.line}" stroke-opacity=".75" stroke-width="${c.w + 1.4}" stroke-linecap="round" stroke-linejoin="round" d="${c.d}"/>`}<path fill="none" stroke="${C[c.c] ?? c.c}" stroke-width="${c.w}" stroke-linecap="round" stroke-linejoin="round" d="${c.d}"/>`).join("");
  const parts = [];
  // Layer order: dark, main (with its shadow side), trim, white, metal. An icon can set its own: a watch's case sits
  // under its face; an eye's white sits under the iris, with the pupil on top.
  const layer = (name) => {
    if (name !== "main") { parts.push(fill(def[name], C[name])); return; }
    parts.push(fill(def.main, C.main));
    if (!def.main?.length) return;
    // The main shape as a clip, for the shadow side and for the pattern or material the module lays in at run time
    // (the <!--ncsoa-pattern--> slot; engine/garment-texture.mjs).
    parts.push(`<defs><clipPath id="m">${def.main.map((d) => `<path fill-rule="evenodd" d="${d}"/>`).join("")}</clipPath></defs>`);
    if (det && def.shade?.length) parts.push(`<g clip-path="url(#m)">${def.shade.map((d) => `<path fill="${C.shade}" d="${d}"/>`).join("")}</g>`);
    parts.push("<!--ncsoa-pattern-->");
    // Redraw main's outline over the shade and pattern, so the edge stays crisp.
    parts.push(def.main.map((d) => `<path fill="none" fill-rule="evenodd" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" d="${d}"/>`).join(""));
  };
  for (const name of def.order ?? ["dark", "main", "trim", "white", "metal"]) layer(name);
  parts.push(cords);
  if (det) {
    parts.push(lines(def.seam, C.line, 1.2));
    parts.push(lines(def.stitch, C.trim, 0.9, "1.6 1.2"));
    parts.push(lines(def.light, C.light, 1.1));
    parts.push((def.dots ?? []).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.metal}" stroke="${C.line}" stroke-width="0.5"/>`).join(""));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${parts.join("")}</svg>`;
}

// The second and third batches (2026-11-12): dresses, robes, underthings, name-picked variants, more garments, armour.
Object.assign(ICONS, VARIANT_ICONS, MORE_ICONS, CYBER_ICONS);

// How it's worn (2026-11-12): a closed front for jackets and coats (the gap filled, a centre seam), and a hood down.
const BODY_NO_HOOD = "M20 12 L10 16 L4 40 L12 42 L16 30 L16 56 L48 56 L48 30 L52 42 L60 40 L54 16 L44 12 Q32 17 20 12 Z";
const HOOD_FOLD = "M20 12 Q32 18 44 12 L43 7 Q32 13 21 7 Z";
const STATE_DEFS = {};
for (const kind of GARMENT_STATES.closed) {
  const d = ICONS[kind];
  if (!d?.dark?.length) continue;
  STATE_DEFS[`${kind}--closed`] = { ...d, dark: [], main: [...d.main, ...d.dark], seam: [...(d.seam ?? []), "M32 16 L32 56"] };
}
for (const kind of GARMENT_STATES.down) {
  const d = ICONS[kind];
  if (!d) continue;
  if (kind === "hoodie" || kind === "hoodie-zip") STATE_DEFS[`${kind}--down`] = { ...d, main: [BODY_NO_HOOD], trim: [HOOD_FOLD, ...d.trim.slice(1)], shade: [], cord: [] };
  else STATE_DEFS[`${kind}--down`] = { ...d, main: d.main.slice(0, -1), dark: [], cord: [] };
}
Object.assign(ICONS, STATE_DEFS);

for (const dir of Object.values(OUT)) fs.mkdirSync(dir, { recursive: true });
let n = 0;
for (const [kind, def] of Object.entries(ICONS)) {
  for (const look of ["flat", "detailed"]) fs.writeFileSync(path.join(OUT[look], `${kind}.svg`), svg(def, look));
  n++;
}
console.log(`wrote ${n} garment icons in two looks (flat, detailed), ${Object.keys(STATE_DEFS).length} of them worn-state versions`);
export { ICONS };
