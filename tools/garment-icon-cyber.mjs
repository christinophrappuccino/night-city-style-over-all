/**
 * tools/garment-icon-cyber.mjs — the fourth batch (GM 2026-11-12): netrunner suit cuts (a leotard cut, shorts, sleeveless),
 * a plain leotard and a wrestling singlet; cropped and high-collar jackets; techwear; chrome-showing cuts (one sleeve,
 * backless); a pauldron; a cyber gauntlet; a neck guard; a neural headband. Same layers as make-garment-icons.mjs.
 */
const circle = (cx, cy, r) => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
const RIGHT = "M33 0 L64 0 L64 64 L37 64 Z";
const FRONT = "M22 8 L10 13 L4 44 L12 46 L16 30 L16 56 L48 56 L48 30 L52 46 L60 44 L54 13 L42 8 Q32 12 22 8 Z";
const CIRCUIT = "M32 8 L32 18 L26 24 L26 32 M32 18 L38 24 L38 32";

export const CYBER_ICONS = {
  // ── netrunner suits and leotards ──
  "bodysuit-netrunner-leotard": {
    main: ["M24 4 Q32 8 40 4 L48 10 L54 34 L49 35 L45 20 L44 36 L41 44 Q35 45 32 52 Q29 45 23 44 L20 36 L19 20 L15 35 L10 34 L16 10 Z"],
    shade: [RIGHT],
    cord: [{ d: CIRCUIT, c: "trim", w: 1.6 }, { d: "M20 22 L18 32 M44 22 L46 32", c: "trim", w: 1.2 }],
    metal: [circle(26, 33, 1.6), circle(38, 33, 1.6), circle(32, 8, 1.8)],
  },
  "bodysuit-netrunner-short": {
    main: ["M24 4 Q32 8 40 4 L48 10 L54 34 L49 35 L45 20 L44 38 L45 48 L36 48 L32 42 L28 48 L19 48 L20 38 L19 20 L15 35 L10 34 L16 10 Z"],
    trim: ["M19.2 44 L28.6 44 L28 48 L19 48 Z M35.4 44 L44.8 44 L45 48 L36 48 Z"],
    shade: [RIGHT], cord: [{ d: CIRCUIT, c: "trim", w: 1.6 }], metal: [circle(26, 33, 1.6), circle(38, 33, 1.6)],
  },
  "bodysuit-netrunner-sleeveless": {
    main: ["M24 4 Q32 8 40 4 L44 8 Q44 16 46 20 L44 38 L46 60 L36 60 L32 42 L28 60 L18 60 L20 38 L18 20 Q20 16 20 8 Z"],
    trim: ["M20 8 L24 4 L25 7 L21.4 10 Z M44 8 L40 4 L39 7 L42.6 10 Z"],
    shade: [RIGHT], cord: [{ d: CIRCUIT, c: "trim", w: 1.6 }, { d: "M22 42 L22 56 M42 42 L42 56", c: "trim", w: 1.2 }],
    metal: [circle(26, 33, 1.6), circle(38, 33, 1.6)],
  },
  "bodysuit-leotard": {
    main: ["M22 4 L26 4 Q28 14 32 14 Q36 14 38 4 L42 4 Q44 16 46 22 L44 36 L41 44 Q35 45 32 52 Q29 45 23 44 L20 36 L18 22 Q20 16 22 4 Z"],
    trim: ["M22 4 L26 4 Q28 14 32 14 Q36 14 38 4 L42 4 L41.4 6.4 Q37 6.4 36 15 Q32 17 28 15 Q27 6.4 22.6 6.4 Z"],
    shade: ["M36 12 Q38 8 38 4 L42 4 Q44 16 46 22 L44 36 L41 44 Q36 45 33 50 Z"], light: ["M22 20 L21.5 34"],
  },
  "bodysuit-singlet": {
    main: ["M22 4 L26 4 Q27 20 32 22 Q37 20 38 4 L42 4 Q44 18 47 26 L46 40 L46 50 L36 50 L32 42 L28 50 L18 50 L18 40 L17 26 Q20 18 22 4 Z"],
    trim: ["M17.6 30 L22 28 L23 44 L18 44 Z M46.4 30 L42 28 L41 44 L46 44 Z", "M18 46 L28.4 46 L28 50 L18 50 Z M35.6 46 L46 46 L46 50 L36 50 Z"],
    shade: ["M36 18 Q38 10 38 4 L42 4 Q44 18 47 26 L46 50 L38 50 Z"],
  },
  // ── jackets ──
  "jacket-cropped": {
    dark: ["M31 14 L33 14 L33 36 L31 36 Z"],
    main: ["M22 8 L10 13 L5 42 L13 44 L17 28 L17 36 L31 36 L31 14 Z", "M42 8 L54 13 L59 42 L51 44 L47 28 L47 36 L33 36 L33 14 Z"],
    trim: ["M18 3 L27 1 L31 14 L24 12 Z M46 3 L37 1 L33 14 L40 12 Z", "M17 33 L31 33 L31 36 L17 36 Z M33 33 L47 33 L47 36 L33 36 Z", "M5 42 L13 44 L12.4 47 L4.4 45 Z M59 42 L51 44 L51.6 47 L59.6 45 Z"],
    shade: ["M42 8 L54 13 L59 42 L51 44 L47 28 L47 36 L33 36 L33 14 Z"], light: ["M10 16 L6 40"],
  },
  "jacket-highcollar": {
    order: ["main", "trim", "dark", "metal"],
    main: [FRONT],
    trim: ["M21 0 L43 0 L42 10 Q32 14 22 10 Z"],
    dark: ["M25 1 L39 1 L38 7.4 Q32 10.6 26 7.4 Z"],
    metal: ["M31.3 12 L32.7 12 L32.7 56 L31.3 56 Z"], shade: [RIGHT], light: ["M10 16 L5 42"],
  },
  "jacket-techwear": {
    main: [FRONT],
    trim: ["M12 20 L50 42 L48 46 L10 24 Z", "M18 46 L28 46 L28 54 L18 54 Z M38 30 L46 30 L46 38 L38 38 Z"],
    metal: ["M22 26 L27 26 L27 32 L22 32 Z M38 38 L43 38 L43 44 L38 44 Z", "M31.3 12 L32.7 12 L32.7 56 L31.3 56 Z"],
    cord: [{ d: "M20 56 L18 63 M24 56 L25 63 M46 56 L47 63", c: "trim", w: 1.8 }], shade: [RIGHT],
  },
  "pants-techwear": {
    main: ["M16 6 L48 6 L52 60 L38 60 L32 22 L26 60 L12 60 Z"],
    trim: ["M16 6 L48 6 L48 12 L16 12 Z", "M12 30 L27 34 L26.5 38 L11.6 34 Z M52 30 L37 34 L37.5 38 L52.4 34 Z", "M11 42 L19 42 L18.4 52 L10.4 52 Z"],
    metal: ["M20 32 L24 33 L23.6 37 L19.6 36 Z M40 33 L44 32 L44.4 36 L40.4 37 Z"],
    cord: [{ d: "M14 36 L13 46 M50 36 L51 46", c: "trim", w: 1.6 }],
    shade: ["M32 22 L38 60 L44 60 L41 20 Q36 16 32 22 Z", "M48 12 L52 60 L46 60 Z"],
  },
  // ── chrome-showing cuts ──
  "top-onesleeve": {
    main: ["M22 6 L12 10 L6 40 L13 42 L16 26 L16 56 L48 56 L48 20 Q45 12 42 6 Q32 14 22 6 Z"],
    trim: ["M22 6 Q32 14 42 6 L40.5 5 Q32 11 23.5 5 Z", "M6 40 L13 42 L12.5 45 L5.5 43 Z"],
    metal: ["M50 14 L58 18 L60 40 L52 42 L50 26 Z"],
    shade: ["M33 12 L42 6 Q45 12 48 20 L48 56 L37 56 Z"], seam: ["M53 22 L55 38 M51 30 L57 30"],
  },
  "top-backless": {
    order: ["main", "dark", "metal"],
    main: ["M18 8 L46 8 L48 30 L44 56 L20 56 L16 30 Z"],
    dark: ["M24 12 Q32 46 40 12 Z"],
    metal: [circle(32, 16, 1.4), circle(32, 21, 1.4), circle(32, 26, 1.4), circle(32, 31, 1.4), circle(32, 36, 1.4)],
    shade: ["M36 8 L46 8 L48 30 L44 56 L38 56 Z"],
  },
  // ── new garment: pauldron ──
  pauldron: {
    main: ["M10 34 Q12 14 34 12 Q54 14 56 32 L50 36 Q44 24 34 24 Q22 24 16 38 Z"],
    trim: ["M14 42 Q20 30 34 30 Q46 30 50 40 L46 44 Q40 36 34 36 Q24 36 18 46 Z"],
    shade: ["M36 12 Q54 14 56 32 L50 36 Q44 26 36 24 Z"],
    dots: [[16, 30, 1.1], [34, 16, 1.1], [51, 28, 1.1], [22, 40, 1], [44, 36, 1]],
    cord: [{ d: "M14 38 L8 50 M48 38 L54 50", c: "dark", w: 2 }],
  },
  // ── hands, neck, head ──
  "gloves-gauntlet": {
    main: ["M16 60 L16 30 L14 14 Q14 10 18 10 Q21 10 21 14 L22 26 L23 8 Q23 4 27 4 Q31 4 31 8 L31 26 L33 8 Q33 4 37 4 Q41 4 41 8 L40 28 L44 20 Q46 16 50 18 Q53 20 51 24 L42 46 L42 60 Z"],
    metal: ["M18 30 L40 30 L40 42 L18 42 Z", "M23 12 L27 12 L27 16 L23 16 Z M33 12 L37 12 L37 16 L33 16 Z M15 16 L19 16 L19 20 L15 20 Z", "M16 50 L42 50 L42 60 L16 60 Z"],
    cord: [{ d: "M20 36 L38 36 M29 30 L29 50", c: "trim", w: 1.4 }], shade: [RIGHT],
  },
  "choker-neckguard": {
    main: ["M14 18 Q32 26 50 18 L50 34 Q32 42 14 34 Z"],
    metal: [circle(22, 30, 2.2), circle(32, 32.6, 2.2), circle(42, 30, 2.2)],
    trim: ["M14 18 Q32 26 50 18 L50 21 Q32 29 14 21 Z"], shade: ["M34 25 Q44 23 50 18 L50 34 Q44 38 36 40 Z"],
    seam: ["M15 27 Q32 34 49 27"],
  },
  "hat-neuralband": {
    main: ["M8 28 Q32 20 56 28 L56 35 Q32 27 8 35 Z"],
    metal: [circle(20, 28, 2.6), circle(32, 25.6, 2.6), circle(44, 28, 2.6)],
    cord: [{ d: "M44 31 Q52 44 46 60 M50 31 Q58 44 56 58", c: "trim", w: 1.8 }],
    shade: ["M34 23 Q46 24 56 28 L56 35 Q46 30 34 28 Z"],
  },
};
