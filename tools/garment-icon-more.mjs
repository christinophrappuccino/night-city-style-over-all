/**
 * tools/garment-icon-more.mjs — the third batch of garment icons (GM 2026-11-12: "All of the above"): eight more
 * garments (eyepatch, piercing, arm and leg warmers, suspenders, apron, sari, hakama), more name-picked variants, and
 * armour. Same layers and sentinels as tools/make-garment-icons.mjs, which draws these too.
 */
const circle = (cx, cy, r) => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
const ring = (cx, cy, r, r2) => `${circle(cx, cy, r)} ${circle(cx, cy, r2)}`;
const RIGHT = "M33 0 L64 0 L64 64 L37 64 Z";
const FRONT = "M22 8 L10 13 L4 44 L12 46 L16 30 L16 56 L48 56 L48 30 L52 46 L60 44 L54 13 L42 8 Q32 12 22 8 Z";
const VEST = "M20 6 L26 6 Q28 20 32 24 Q36 20 38 6 L44 6 Q46 18 50 22 L50 56 L14 56 L14 22 Q18 18 20 6 Z";
const BOOT = "M14 6 L30 6 L30 40 L54 46 L56 56 L10 56 L12 34 Z";

export const MORE_ICONS = {
  // ── new garments ──
  eyepatch: {
    cord: [{ d: "M4 22 Q24 20 30 28 M40 32 Q52 34 60 44", c: "dark", w: 2.2 }],
    main: ["M28 26 Q40 22 44 32 Q44 44 34 44 Q26 42 26 34 Z"],
    shade: ["M36 24 Q44 26 44 32 Q44 44 36 44 Z"],
    stitch: ["M29 30 Q38 26 42 33 Q41 41 34 41 Q28 39 29 30"],
  },
  piercing: {
    cord: [{ d: `${circle(20, 30, 7)}`, c: "metal", w: 2.4 }, { d: "M40 22 L52 22", c: "metal", w: 2.4 }, { d: `M30 46 Q36 54 42 46`, c: "metal", w: 2.4 }],
    metal: [circle(38, 22, 2.6), circle(54, 22, 2.6), circle(29, 45, 2.2), circle(43, 45, 2.2)],
    trim: [circle(20, 37, 2.4)],
  },
  armwarmers: {
    main: ["M10 6 L24 6 L22 58 L14 58 Z", "M40 6 L54 6 L50 58 L42 58 Z"],
    trim: ["M10 6 L24 6 L23.7 11 L10.3 11 Z M40 6 L54 6 L53.7 11 L40.3 11 Z", "M14.2 54 L22.2 54 L22 58 L14 58 Z M42.2 54 L50.2 54 L50 58 L42 58 Z"],
    shade: ["M19 6 L24 6 L22 58 L18 58 Z M48 6 L54 6 L50 58 L46 58 Z"],
    seam: ["M12 18 L23 18 M12 26 L22.8 26 M13 34 L22.6 34 M13 42 L22.4 42 M41 18 L53.4 18 M41.4 26 L52.8 26 M41.8 34 L52.2 34 M42 42 L51.6 42"],
  },
  legwarmers: {
    main: ["M12 10 L28 10 L27 54 L13 54 Z", "M36 10 L52 10 L51 54 L37 54 Z"],
    trim: ["M12 10 L28 10 L28 15 L12 15 Z M36 10 L52 10 L52 15 L36 15 Z", "M13 49 L27 49 L27 54 L13 54 Z M37 49 L51 49 L51 54 L37 54 Z"],
    shade: ["M22 10 L28 10 L27 54 L22 54 Z M46 10 L52 10 L51 54 L46 54 Z"],
    seam: ["M15 16 L15 48 M18 16 L18 48 M21 16 L21 48 M24 16 L24 48 M39 16 L39 48 M42 16 L42 48 M45 16 L45 48 M48 16 L48 48"],
  },
  suspenders: {
    cord: [{ d: "M20 4 L24 58 M44 4 L40 58", c: "main", w: 4 }, { d: "M22 30 L42 30", c: "main", w: 3 }],
    metal: ["M21 54 L27 54 L27 60 L21 60 Z M37 54 L43 54 L43 60 L37 60 Z", circle(32, 30, 3)],
    stitch: ["M20 8 L23.4 54 M44 8 L40.6 54"],
  },
  apron: {
    cord: [{ d: "M22 6 Q32 0 42 6", c: "trim", w: 2 }, { d: "M14 30 L4 34 M50 30 L60 34", c: "trim", w: 2 }],
    main: ["M22 6 L42 6 L44 28 L50 30 L50 60 L14 60 L14 30 L20 28 Z"],
    trim: ["M22 40 L42 40 L42 50 L22 50 Z"],
    shade: [RIGHT],
    seam: ["M32 40 L32 50"], stitch: ["M16 57 L48 57"],
  },
  sari: {
    main: ["M20 14 L30 10 L44 12 L46 26 L44 34 L52 60 L12 60 L20 34 L18 24 Z"],
    trim: ["M30 10 L44 12 L48 22 L24 56 L18 54 L40 22 Z", "M12 57 L52 57 L52 60 L12 60 Z"],
    shade: ["M36 30 L44 34 L52 60 L40 60 Z"],
    stitch: ["M31 14 L42 16 M28 24 L42 22 M20 52 L42 22"], seam: ["M24 36 L18 58 M32 36 L30 59"],
  },
  hakama: {
    main: ["M12 14 L52 14 L56 60 L36 60 L32 30 L28 60 L8 60 Z"],
    trim: ["M12 10 L52 10 L52 16 L12 16 Z", "M30 16 L34 16 L34 26 L30 26 Z"],
    shade: ["M32 30 L36 60 L46 60 L40 16 Z", "M52 16 L56 60 L50 60 Z"],
    seam: ["M18 18 L13 58 M24 18 L21 58 M40 18 L43 58 M46 18 L51 58"],
  },
  // ── tops ──
  "top-hawaiian": {
    dark: ["M30 14 L34 14 L34 56 L30 56 Z"],
    main: ["M22 6 L10 12 L5 28 L13 31 L16 22 L16 56 L31 56 L31 15 Z", "M42 6 L54 12 L59 28 L51 31 L48 22 L48 56 L33 56 L33 15 Z"],
    trim: ["M22 6 L31 15 L26 20 L18 9 Z M42 6 L33 15 L38 20 L46 9 Z"],
    shade: ["M42 6 L54 12 L59 28 L51 31 L48 22 L48 56 L33 56 L33 15 Z"],
    dots: [[29, 24, 1], [29, 34, 1], [29, 44, 1]],
  },
  "top-jersey": {
    main: ["M22 6 L12 10 L4 22 L12 27 L16 22 L16 58 L48 58 L48 22 L52 27 L60 22 L52 10 L42 6 L32 16 Z"],
    trim: ["M22 6 L32 16 L42 6 L39 5 L32 12 L25 5 Z", "M4 22 L12 27 L13 24.6 L5.4 19.8 Z M60 22 L52 27 L51 24.6 L58.6 19.8 Z", "M24 28 L30 28 L30 46 L24 46 Z M34 28 L40 28 L40 31 L37 31 L37 34 L40 34 L40 46 L34 46 L34 43 L37 43 L37 37 L34 37 Z"],
    shade: ["M36 12 L42 6 L52 10 L60 22 L52 27 L48 22 L48 58 L40 58 Z"],
  },
  "top-halter": {
    cord: [{ d: "M26 16 L32 4 L38 16", c: "main", w: 3 }],
    main: ["M22 16 Q32 22 42 16 L46 30 L44 46 L20 46 L18 30 Z"],
    trim: ["M20 42 L44 42 L44 46 L20 46 Z"],
    shade: ["M34 20 L42 16 L46 30 L44 46 L36 46 Z"],
  },
  "top-tube": {
    main: ["M14 22 Q32 18 50 22 L50 42 Q32 38 14 42 Z"],
    trim: ["M14 22 Q32 18 50 22 L50 25 Q32 21 14 25 Z"],
    shade: ["M36 20 Q44 20 50 22 L50 42 Q44 40 36 39 Z"],
    seam: ["M16 30 Q32 26 48 30 M16 35 Q32 31 48 35"],
  },
  "top-cardigan": {
    dark: ["M30 12 L34 12 L34 58 L30 58 Z"],
    main: ["M22 6 L12 10 L6 42 L13 44 L17 24 L17 58 L31 58 L31 14 Z", "M42 6 L52 10 L58 42 L51 44 L47 24 L47 58 L33 58 L33 14 Z"],
    trim: ["M22 6 L31 14 L31 58 L28 58 L28 16 L20 8 Z M42 6 L33 14 L33 58 L36 58 L36 16 L44 8 Z", "M17 54 L28 54 L28 58 L17 58 Z M36 54 L47 54 L47 58 L36 58 Z"],
    shade: ["M42 6 L52 10 L58 42 L51 44 L47 24 L47 58 L33 58 L33 14 Z"],
    dots: [[29.5, 26, 1], [29.5, 36, 1], [29.5, 46, 1]], seam: ["M19 40 L26 40 M38 40 L45 40"],
  },
  "top-pajamas": {
    main: ["M22 4 L12 8 L8 26 L14 28 L17 18 L17 34 L47 34 L47 18 L50 28 L56 26 L52 8 L42 4 L32 12 Z", "M18 36 L46 36 L48 62 L36 62 L32 44 L28 62 L16 62 Z"],
    trim: ["M22 4 L32 12 L28 15 L20 7 Z M42 4 L32 12 L36 15 L44 7 Z", "M8 26 L14 28 L13.6 30.4 L7.6 28.4 Z M56 26 L50 28 L50.4 30.4 L56.4 28.4 Z"],
    shade: ["M36 9 L42 4 L52 8 L56 26 L50 28 L47 18 L47 34 L38 34 Z M32 44 L36 62 L42 62 L40 38 Z"],
    seam: ["M32 13 L32 34"], dots: [[32, 18, 0.9], [32, 24, 0.9], [32, 30, 0.9]],
  },
  // ── jackets, vests ──
  "jacket-varsity": {
    dark: ["M31 14 L33 14 L33 52 L31 52 Z"],
    trim: ["M22 8 L10 14 L5 42 L13 44 L17 30 Z", "M42 8 L54 14 L59 42 L51 44 L47 30 Z", "M22 8 Q32 13 42 8 L42 12 Q32 17 22 12 Z", "M17 50 L47 50 L47 56 L17 56 Z"],
    main: ["M22 8 L17 30 L17 52 L31 52 L31 14 Z", "M42 8 L47 30 L47 52 L33 52 L33 14 Z"],
    order: ["dark", "main", "trim", "white"],
    white: ["M20 22 L27 22 L27 24 L24.4 24 L24.4 34 L22.6 34 L22.6 24 L20 24 Z"],
    shade: ["M42 8 L47 30 L47 52 L33 52 L33 14 Z"],
    dots: [[32, 20, 1], [32, 28, 1], [32, 36, 1], [32, 44, 1]],
  },
  "jacket-military": {
    main: [FRONT],
    trim: ["M18 20 L28 20 L28 30 L18 30 Z M36 20 L46 20 L46 30 L36 30 Z", "M18 36 L28 36 L28 48 L18 48 Z M36 36 L46 36 L46 48 L36 48 Z", "M12 11 L22 8 L22.6 11 L12.8 14 Z M52 11 L42 8 L41.4 11 L51.2 14 Z"],
    shade: [RIGHT],
    seam: ["M32 12 L32 56", "M18 23 L28 23 M36 23 L46 23 M18 39 L28 39 M36 39 L46 39"], dots: [[23, 25, 0.9], [41, 25, 0.9], [23, 42, 0.9], [41, 42, 0.9], [32, 18, 1], [32, 30, 1], [32, 42, 1]],
  },
  "vest-tactical": {
    main: [VEST],
    trim: ["M16 30 L24 30 L24 40 L16 40 Z M26 30 L31 30 L31 40 L26 40 Z M33 30 L38 30 L38 40 L33 40 Z M40 30 L48 30 L48 40 L40 40 Z", "M14 46 L50 46 L50 52 L14 52 Z"],
    shade: [RIGHT],
    seam: ["M16 33 L24 33 M26 33 L31 33 M33 33 L38 33 M40 33 L48 33"], stitch: ["M16 44 L48 44"], dots: [[20, 35, 0.9], [44, 35, 0.9]],
  },
  "vest-hivis": {
    main: [VEST],
    trim: ["M14 34 L50 34 L50 38 L14 38 Z", "M14 44 L50 44 L50 48 L14 48 Z", "M20 6 L24 6 L26 34 L22 34 Z M44 6 L40 6 L38 34 L42 34 Z"],
    shade: [RIGHT], seam: ["M32 24 L32 56"],
  },
  "vest-puffer": {
    main: [VEST],
    trim: ["M20 6 L26 6 L26.6 9 L19.4 9 Z M38 6 L44 6 L44.6 9 L37.4 9 Z"],
    metal: ["M31.3 24 L32.7 24 L32.7 56 L31.3 56 Z"],
    shade: [RIGHT],
    seam: ["M14 30 L50 30 M14 38 L50 38 M14 46 L50 46 M16 22 L48 22"],
  },
  "vest-waistcoat": {
    order: ["white", "main", "trim"],
    white: ["M24 4 L32 22 L40 4 Z"],
    main: ["M20 4 L26 4 L32 22 L32 54 L24 58 L14 52 L14 22 Q18 16 20 4 Z", "M44 4 L38 4 L32 22 L32 54 L40 58 L50 52 L50 22 Q46 16 44 4 Z"],
    trim: ["M18 36 L25 36 L25 38 L18 38 Z M39 36 L46 36 L46 38 L39 38 Z"],
    shade: ["M44 4 L38 4 L32 22 L32 54 L40 58 L50 52 L50 22 Q46 16 44 4 Z"],
    dots: [[30, 28, 1], [30, 36, 1], [30, 44, 1]],
  },
  "jacket-bolero": {
    main: ["M22 8 L10 12 L4 34 L11 36 L16 24 L18 30 Q24 30 27 22 L30 12 Z", "M42 8 L54 12 L60 34 L53 36 L48 24 L46 30 Q40 30 37 22 L34 12 Z"],
    trim: ["M4 34 L11 36 L10.4 39 L3.4 37 Z M60 34 L53 36 L53.6 39 L60.6 37 Z"],
    shade: ["M42 8 L54 12 L60 34 L53 36 L48 24 L46 30 Q40 30 37 22 L34 12 Z"],
  },
  // ── bottoms ──
  "pants-baggy": {
    main: ["M14 6 L50 6 L58 60 L38 60 L32 24 L26 60 L6 60 Z"],
    trim: ["M14 6 L50 6 L50 12 L14 12 Z"],
    shade: ["M32 24 L38 60 L46 60 L42 20 Z", "M50 12 L58 60 L52 60 Z"],
    seam: ["M14 40 Q20 42 18 50 M50 40 Q44 42 46 50"], stitch: ["M15 9 L49 9"],
  },
  "bodysuit-overalls": {
    cord: [{ d: "M22 4 L22 20 M42 4 L42 20", c: "main", w: 3 }],
    main: ["M20 18 L44 18 L44 30 L48 30 L52 60 L38 60 L32 38 L26 60 L12 60 L16 30 L20 30 Z"],
    trim: ["M24 22 L40 22 L40 30 L24 30 Z"],
    metal: [circle(22, 19, 1.8), circle(42, 19, 1.8)],
    shade: ["M32 38 L38 60 L44 60 L41 34 Z", "M44 18 L48 30 L52 60 L46 60 Z"],
    stitch: ["M21 20 L43 20 M17 32 L47 32"],
  },
  "shorts-bike": {
    main: ["M16 12 L48 12 L50 42 L36 42 L32 26 L28 42 L14 42 Z"],
    trim: ["M16 12 L48 12 L48 17 L16 17 Z"],
    shade: ["M32 26 L36 42 L42 42 L39 22 Z"], seam: ["M15 30 L28 32 M49 30 L36 32"],
  },
  "shorts-cargo": {
    main: ["M14 8 L50 8 L54 42 L36 44 L32 24 L28 44 L10 42 Z"],
    trim: ["M14 8 L50 8 L50 14 L14 14 Z", "M10 26 L18 26 L17 36 L9.5 36 Z M46 26 L54 26 L54.5 36 L47 36 Z"],
    shade: ["M32 24 L36 44 L44 43 L40 20 Z"], seam: ["M10 29 L17.8 29 M46.2 29 L54 29"],
  },
  // ── bodysuits ──
  "bodysuit-jumpsuit": {
    main: ["M22 4 L12 8 L8 30 L14 32 L17 20 L17 40 L18 60 L30 60 L32 44 L34 60 L46 60 L47 40 L47 20 L50 32 L56 30 L52 8 L42 4 Q32 10 22 4 Z"],
    trim: ["M22 4 L32 10 L42 4 L44 8 L36 14 L32 12 L28 14 L20 8 Z", "M17 36 L47 36 L47 40 L17 40 Z", "M20 20 L28 20 L28 28 L20 28 Z M36 20 L44 20 L44 28 L36 28 Z"],
    metal: ["M31.3 12 L32.7 12 L32.7 36 L31.3 36 Z"], shade: [RIGHT],
  },
  "bodysuit-catsuit": {
    main: ["M24 4 Q32 8 40 4 L48 10 L54 34 L49 35 L45 20 L44 38 L46 60 L36 60 L32 42 L28 60 L18 60 L20 38 L19 20 L15 35 L10 34 L16 10 Z"],
    shade: [RIGHT], cord: [{ d: "M22 12 Q24 30 22 56", c: "white", w: 1.6 }], metal: ["M31.4 6 L32.6 6 L32.6 32 L31.4 32 Z"],
  },
  "bodysuit-wetsuit": {
    main: ["M24 4 Q32 8 40 4 L48 10 L54 34 L49 35 L45 20 L44 38 L46 60 L36 60 L32 42 L28 60 L18 60 L20 38 L19 20 L15 35 L10 34 L16 10 Z"],
    trim: ["M16 10 L24 4 L26 14 L20 22 L19 20 Z M48 10 L40 4 L38 14 L44 22 L45 20 Z", "M19 30 L45 30 L45 34 L19 34 Z"],
    shade: [RIGHT], stitch: ["M20 22 L44 22"],
  },
  "bodysuit-hazmat": {
    main: ["M18 18 L8 22 L4 46 L12 48 L15 34 L14 60 L30 60 L32 46 L34 60 L50 60 L49 34 L52 48 L60 46 L56 22 L46 18 Z", "M18 18 Q18 2 32 2 Q46 2 46 18 Z"],
    dark: ["M24 8 L40 8 L40 16 L24 16 Z"],
    order: ["main", "dark", "trim", "metal"],
    trim: ["M14 40 L50 40 L50 44 L14 44 Z", circle(16, 26, 3)],
    metal: [ring(32, 22, 4, 2.6)], shade: [RIGHT], cord: [{ d: "M27 10 L31 10", c: "white", w: 1.4 }],
  },
  "bodysuit-flight": {
    main: ["M22 4 L12 8 L8 30 L14 32 L17 20 L17 40 L18 60 L30 60 L32 44 L34 60 L46 60 L47 40 L47 20 L50 32 L56 30 L52 8 L42 4 Q32 10 22 4 Z"],
    trim: ["M20 14 L28 14 L28 20 L20 20 Z", "M38 14 L44 14 L44 20 L38 20 Z", "M18 44 L28 44 L28 52 L18 52 Z M36 44 L46 44 L46 52 L36 52 Z"],
    metal: ["M31.3 8 L32.7 8 L32.7 40 L31.3 40 Z"], shade: [RIGHT], stitch: ["M17 38 L47 38"],
  },
  "bodysuit-netrunner": {
    main: ["M24 4 Q32 8 40 4 L48 10 L54 34 L49 35 L45 20 L44 38 L46 60 L36 60 L32 42 L28 60 L18 60 L20 38 L19 20 L15 35 L10 34 L16 10 Z"],
    shade: [RIGHT],
    cord: [{ d: "M32 8 L32 20 L26 26 L26 36 M32 20 L38 26 L38 36 M22 40 L22 54 M42 40 L42 54", c: "trim", w: 1.6 }],
    metal: [circle(26, 37, 1.6), circle(38, 37, 1.6), circle(32, 8, 1.8)],
  },
  "bodysuit-swimsuit": {
    main: ["M22 6 L26 6 Q28 18 32 18 Q36 18 38 6 L42 6 Q44 18 46 26 L44 40 Q38 44 34 54 L30 54 Q26 44 20 40 L18 26 Q20 18 22 6 Z"],
    trim: ["M18.6 30 L45.4 30 L45 33 L19 33 Z"], shade: ["M36 14 Q38 10 38 6 L42 6 Q44 18 46 26 L44 40 Q38 44 34 54 L33 54 Z"],
  },
  "bodysuit-onesie": {
    main: ["M20 14 L10 18 L6 40 L13 42 L16 30 L16 60 L30 60 L32 46 L34 60 L48 60 L48 30 L51 42 L58 40 L54 18 L44 14 Z", "M20 15 Q20 2 32 2 Q44 2 44 15 Z"],
    trim: [circle(23, 4, 4), circle(41, 4, 4), "M16 56 L30 56 L30 60 L16 60 Z M34 56 L48 56 L48 60 L34 60 Z"],
    dark: ["M25 15 Q25 8 32 8 Q39 8 39 15 Z"], order: ["trim", "main", "dark", "metal"],
    metal: ["M31.3 16 L32.7 16 L32.7 44 L31.3 44 Z"], shade: [RIGHT],
  },
  // ── headwear ──
  "hat-beret": {
    main: ["M8 34 Q8 18 32 16 Q58 18 54 32 Q48 40 30 38 Q14 38 8 34 Z"],
    trim: ["M16 36 Q32 40 48 36 L48 41 Q32 45 16 41 Z", circle(32, 15, 2.4)],
    shade: ["M34 17 Q58 18 54 32 Q50 37 40 38 Z"],
  },
  "hat-cowboy": {
    main: ["M18 34 Q18 16 26 14 Q32 18 38 14 Q46 16 46 34 Z", "M2 34 Q8 42 32 42 Q56 42 62 34 Q56 46 32 46 Q8 46 2 34 Z"],
    trim: ["M18 30 L46 30 L46 35 L18 35 Z"], shade: ["M33 16 Q40 15 46 34 L38 34 Z"],
  },
  "hat-tophat": {
    main: ["M20 8 L44 8 L44 40 L20 40 Z", "M8 42 Q32 36 56 42 Q32 48 8 42 Z"],
    trim: ["M20 32 L44 32 L44 38 L20 38 Z"], shade: ["M34 8 L44 8 L44 40 L34 40 Z"], light: ["M23 12 L23 30"],
  },
  "hat-hardhat": {
    main: ["M10 40 Q10 14 32 12 Q54 14 54 40 Z", "M4 40 L60 40 L60 46 L4 46 Z"],
    trim: ["M29 12.2 L35 12.2 L35 40 L29 40 Z"], shade: ["M36 13 Q54 14 54 40 L42 40 Z"],
  },
  "hat-tiara": {
    main: ["M8 44 Q32 34 56 44 L56 48 Q32 38 8 48 Z", "M14 40 L18 26 L24 38 L32 18 L40 38 L46 26 L50 40 Q32 34 14 40 Z"],
    trim: [circle(32, 24, 3), circle(18, 30, 2), circle(46, 30, 2)], cord: [{ d: "M30 22 L31.5 20.5", c: "white", w: 1 }],
  },
  "hat-turban": {
    main: ["M10 40 Q8 14 32 10 Q56 14 54 40 Q32 46 10 40 Z"],
    trim: [circle(32, 22, 4)], seam: ["M12 32 Q30 16 52 26 M12 38 Q32 22 54 34 M16 22 Q34 18 48 40"], shade: ["M34 12 Q56 14 54 40 Q46 42 40 43 Z"],
  },
  "hat-hijab": {
    main: ["M14 28 Q14 6 32 6 Q50 6 50 28 L52 56 Q32 62 12 56 Z"],
    white: ["M22 26 Q22 14 32 14 Q42 14 42 26 L42 40 Q32 46 22 40 Z"],
    order: ["main", "white", "trim"], trim: ["M20 22 Q32 10 44 22 L44 26 Q32 14 20 26 Z"],
    shade: ["M36 7 Q50 8 50 28 L52 56 Q44 59 38 60 Z"], seam: ["M16 44 Q32 52 48 44"],
  },
  "hat-hairclip": {
    main: ["M10 30 L40 24 Q46 23 46 28 Q46 33 40 34 L10 34 Z"],
    trim: ["M44 22 L52 18 L54 26 L50 30 L54 36 L46 34 Z", circle(50, 27, 2.4)],
    metal: ["M12 31 L38 27.4 L38 29 L12 32.4 Z"], shade: ["M10 31 L46 28 Q46 33 40 34 L10 34 Z"],
  },
  // ── footwear ──
  "boots-cowboy": {
    main: ["M16 4 L32 4 L30 38 Q40 40 50 44 Q58 47 60 52 L58 56 L18 56 L18 48 L14 40 Z"],
    trim: ["M18 50 L26 50 L25 58 L18 58 Z", "M18 56 L58 56 L58 58 L26 58 Z"],
    shade: ["M30 38 Q40 40 50 44 Q58 47 60 52 L58 56 L36 56 Z"],
    seam: ["M20 10 Q24 18 20 26 Q24 30 28 24 M26 8 Q28 16 26 22"], stitch: ["M16 7 L32 7"],
  },
  "shoes-platform": {
    main: ["M8 36 Q10 26 20 26 L28 28 Q42 32 52 36 Q60 38 60 42 L8 42 Z"],
    trim: ["M6 42 L60 42 L60 54 L6 54 Z"],
    cord: [{ d: "M22 29 L26 34 M26 29.5 L30 35 M30 30.5 L34 36", c: "white", w: 1.2 }],
    shade: ["M38 33 Q48 35 52 36 Q60 38 60 42 L40 42 Z"], seam: ["M6 48 L60 48"],
  },
  "shoes-slippers": {
    main: ["M6 46 Q6 38 18 38 L40 38 Q56 38 58 46 Q58 52 46 52 L16 52 Q6 52 6 46 Z"],
    trim: ["M30 38 Q44 32 56 42 Q58 46 56 48 Q44 40 30 44 Z"],
    shade: ["M40 38 Q56 38 58 46 Q58 52 46 52 L42 52 Z"], cord: [{ d: `${circle(50, 38, 3)}`, c: "white", w: 1.4 }],
  },
  "shoes-skates": {
    main: ["M16 4 L32 4 L32 30 L50 34 Q58 36 58 42 L14 42 L14 30 Z"],
    trim: ["M12 42 L60 42 L60 46 L12 46 Z", "M16 4 L32 4 L32 9 L16 9 Z"],
    metal: [circle(18, 52, 5), circle(30, 52, 5), circle(42, 52, 5), circle(54, 52, 5)],
    dark: [circle(18, 52, 2), circle(30, 52, 2), circle(42, 52, 2), circle(54, 52, 2)], order: ["main", "trim", "metal", "dark"],
    cord: [{ d: "M18 14 L28 17 M28 14 L18 17 M18 20 L28 23 M28 20 L18 23", c: "white", w: 1.2 }], shade: ["M32 30 L50 34 Q58 36 58 42 L36 42 Z"],
  },
  // ── outerwear ──
  "cloak-poncho": {
    main: ["M32 4 L60 34 L52 44 L12 44 L4 34 Z"],
    trim: ["M26 10 L38 10 L36 16 L28 16 Z", "M12 44 L52 44 L52 48 L12 48 Z"],
    stitch: ["M12 30 L52 30 M8 36 L56 36 M16 24 L48 24"], shade: ["M33 6 L60 34 L52 44 L36 44 Z"],
    seam: ["M14 48 L14 54 M20 48 L20 54 M26 48 L26 54 M32 48 L32 54 M38 48 L38 54 M44 48 L44 54 M50 48 L50 54"],
  },
  "coat-raincoat": {
    dark: ["M31 16 L33 16 L33 60 L31 60 Z"],
    main: ["M20 14 L10 18 L5 46 L12 48 L15 32 L14 60 L31 60 L31 16 Z", "M44 14 L54 18 L59 46 L52 48 L49 32 L50 60 L33 60 L33 16 Z", "M20 15 Q20 2 32 2 Q44 2 44 15 L40 17 Q40 8 32 8 Q24 8 24 17 Z"],
    trim: ["M18 40 L27 40 L27 44 L18 44 Z M37 40 L46 40 L46 44 L37 44 Z"],
    shade: ["M44 14 L54 18 L59 46 L52 48 L49 32 L50 60 L33 60 L33 16 Z"],
    dots: [[29, 24, 1.2], [29, 34, 1.2], [29, 44, 1.2], [29, 54, 1.2]], light: ["M9 22 L6 44 M17 36 L16 58"],
  },
  "scarf-shawl": {
    main: ["M4 16 Q32 34 60 16 L46 50 Q32 58 18 50 Z"],
    trim: ["M4 16 Q32 34 60 16 L58 21 Q32 39 6 21 Z"],
    shade: ["M36 30 Q48 26 60 16 L46 50 Q40 54 36 55 Z"],
    seam: ["M18 50 L16 56 M24 53 L23 59 M32 55 L32 61 M40 53 L41 59 M46 50 L48 56"],
  },
  "scarf-stole": {
    main: ["M6 22 Q32 10 58 22 Q60 28 54 30 Q32 20 10 30 Q4 28 6 22 Z", "M10 30 Q16 30 20 34 L18 56 Q12 58 10 54 Z", "M54 30 Q48 30 44 34 L46 56 Q52 58 54 54 Z"],
    shade: ["M36 15 Q50 17 58 22 Q60 28 54 30 Q46 24 36 21 Z"],
    seam: ["M14 22 L16 26 M22 18 L23 22 M30 16 L30 20 M38 16 L37 20 M46 18 L45 22"],
  },
  // ── skirts and dresses ──
  "skirt-maxi": {
    main: ["M20 6 L44 6 L54 62 L10 62 Z"], trim: ["M20 6 L44 6 L44.8 11 L19.2 11 Z"],
    shade: ["M36 11 L44.8 11 L54 62 L40 62 Z"], seam: ["M26 12 L20 61 M32 12 L32 61 M38 12 L44 61"],
  },
  "skirt-tutu": {
    main: ["M24 22 L40 22 Q60 30 58 40 Q32 48 6 40 Q4 30 24 22 Z"],
    trim: ["M22 18 L42 18 L42 23 L22 23 Z"],
    seam: ["M12 32 L8 40 M18 28 L14 42 M26 26 L24 44 M32 26 L32 45 M38 26 L40 44 M46 28 L50 42 M52 32 L56 40"],
    shade: ["M36 23 L40 22 Q60 30 58 40 Q48 43 40 44 Z"],
  },
  "dress-aodai": {
    main: ["M26 4 L38 4 L38 8 L46 12 L42 24 L40 30 L44 46 L40 46 L36 34 L28 34 L24 46 L20 46 L24 30 L22 24 L18 12 L26 8 Z", "M26 34 L38 34 L40 62 L33 62 L32 48 L31 62 L24 62 Z"],
    trim: ["M26 1 L38 1 L38 8 L26 8 Z"], order: ["trim", "main"],
    shade: ["M33 8 L38 8 L46 12 L42 24 L40 30 L44 46 L40 46 L36 34 L33 34 Z"],
    dots: [[36, 10, 0.9], [40, 13, 0.9]],
  },
  "dress-hanbok": {
    trim: ["M20 6 L32 4 L44 6 L46 16 L18 16 Z", "M26 6 L38 16 L36 18 L28 10 Z"],
    main: ["M18 16 L46 16 Q56 40 54 60 L10 60 Q8 40 18 16 Z"],
    order: ["main", "trim"],
    cord: [{ d: "M30 12 L26 24 M30 12 L34 26", c: "white", w: 1.4 }],
    shade: ["M36 16 L46 16 Q56 40 54 60 L40 60 Z"], seam: ["M24 20 L18 59 M32 20 L32 60 M40 20 L46 59"],
  },
  "bra-bikini": {
    cord: [{ d: "M20 18 L24 4 M44 18 L40 4 M6 30 L18 30 M46 30 L58 30", c: "trim", w: 1.4 }],
    main: ["M10 34 L22 16 L30 34 Q20 38 10 34 Z", "M34 34 L42 16 L54 34 Q44 38 34 34 Z"],
    shade: ["M42 16 L54 34 Q48 36 44 36 Z"], cord2: [],
  },
  // ── bags ──
  "bag-messenger": {
    cord: [{ d: "M8 30 Q32 -6 56 30", c: "trim", w: 3.4 }],
    main: ["M6 28 L58 28 L58 58 L6 58 Z"], trim: ["M6 28 L58 28 L58 44 L6 44 Z"],
    metal: ["M18 40 L22 40 L22 48 L18 48 Z M42 40 L46 40 L46 48 L42 48 Z"], shade: ["M36 28 L58 28 L58 58 L40 58 Z"],
  },
  "bag-duffel": {
    cord: [{ d: "M20 24 Q32 8 44 24", c: "trim", w: 3 }],
    main: ["M10 26 Q6 26 6 32 L6 50 Q6 56 12 56 L52 56 Q58 56 58 50 L58 32 Q58 26 54 26 Z"],
    trim: [circle(7, 41, 6), circle(57, 41, 6)],
    metal: ["M14 27 L50 27 L50 29 L14 29 Z"], shade: ["M36 26 L54 26 Q58 26 58 32 L58 50 Q58 56 52 56 L40 56 Z"],
  },
  "bag-deck": {
    cord: [{ d: "M4 6 L44 26", c: "trim", w: 3 }],
    main: ["M18 24 L58 24 L58 50 L18 50 Z"],
    dark: ["M22 28 L54 28 L54 40 L22 40 Z"], order: ["main", "dark", "trim", "metal"],
    trim: ["M18 44 L58 44 L58 50 L18 50 Z"],
    cord2: [], metal: [circle(26, 47, 1.4), circle(32, 47, 1.4)],
    cordTop: [],
  },
  // ── armour (CPR armour items; the name can also pick a clothing icon) ──
  "armor-kevlar": {
    main: [VEST], trim: ["M14 40 L50 40 L50 46 L14 46 Z"], shade: [RIGHT],
    stitch: ["M18 26 L46 26 M18 33 L46 33"], seam: ["M32 24 L32 56"],
  },
  "armor-lightjack": {
    main: [FRONT],
    trim: ["M18 24 L30 24 L30 36 L18 36 Z M34 24 L46 24 L46 36 L34 36 Z", "M16 46 L48 46 L48 52 L16 52 Z"],
    shade: [RIGHT], seam: ["M32 12 L32 56"],
  },
  "armor-mediumjack": {
    main: [FRONT],
    trim: ["M17 20 L31 20 L31 34 L17 34 Z M33 20 L47 20 L47 34 L33 34 Z", "M17 36 L31 36 L31 48 L17 48 Z M33 36 L47 36 L47 48 L33 48 Z", "M4 30 L14 30 L13 36 L5 36 Z M60 30 L50 30 L51 36 L59 36 Z"],
    shade: [RIGHT],
  },
  "armor-heavyjack": {
    main: [FRONT],
    metal: ["M17 18 L31 18 L31 34 L17 34 Z M33 18 L47 18 L47 34 L33 34 Z", "M17 36 L31 36 L31 50 L17 50 Z M33 36 L47 36 L47 50 L33 50 Z", "M8 14 L22 9 L23 15 L10 20 Z M56 14 L42 9 L41 15 L54 20 Z"],
    shade: [RIGHT], dots: [[19, 20, 0.8], [29, 20, 0.8], [35, 20, 0.8], [45, 20, 0.8], [19, 38, 0.8], [29, 38, 0.8], [35, 38, 0.8], [45, 38, 0.8]],
  },
  "armor-flak": {
    main: [VEST],
    trim: ["M14 28 L50 28 L50 33 L14 33 Z", "M14 38 L50 38 L50 43 L14 43 Z", "M14 48 L50 48 L50 53 L14 53 Z"],
    shade: [RIGHT],
  },
  "armor-metalgear": {
    main: ["M18 6 L46 6 L52 14 L52 40 L46 58 L18 58 L12 40 L12 14 Z"],
    metal: ["M18 10 L46 10 L48 16 L48 30 L16 30 L16 16 Z", "M18 34 L46 34 L46 54 L18 54 Z"],
    trim: ["M30 10 L34 10 L34 54 L30 54 Z"],
    dots: [[20, 13, 1], [44, 13, 1], [20, 51, 1], [44, 51, 1]], shade: [RIGHT],
  },
  "armor-bodyweight": {
    main: ["M24 4 Q32 8 40 4 L48 10 L54 34 L49 35 L45 20 L44 38 L46 60 L36 60 L32 42 L28 60 L18 60 L20 38 L19 20 L15 35 L10 34 L16 10 Z"],
    trim: ["M20 14 L44 14 L44 30 L20 30 Z", "M20 44 L28 44 L27 54 L21 54 Z M36 44 L44 44 L43 54 L37 54 Z"],
    shade: [RIGHT], seam: ["M32 14 L32 30 M20 22 L44 22"],
  },
  "armor-leathers": {
    dark: ["M29 18 L35 18 L35 58 L29 58 Z"],
    main: ["M22 8 L10 13 L4 44 L12 46 L16 30 L16 58 L30 58 L30 18 Z", "M42 8 L54 13 L60 44 L52 46 L48 30 L48 58 L34 58 L34 18 Z"],
    trim: ["M22 8 L30 18 L26 22 L18 12 Z M42 8 L34 18 L38 22 L46 12 Z", "M6 28 L14 28 L13 34 L5 34 Z M58 28 L50 28 L51 34 L59 34 Z"],
    shade: ["M42 8 L54 13 L60 44 L52 46 L48 30 L48 58 L34 58 L34 18 Z"],
  },
  "armor-helmet": {
    order: ["main", "dark", "trim", "metal"],
    main: ["M10 42 Q8 10 32 8 Q56 10 54 42 L48 50 L16 50 Z"],
    dark: ["M14 26 L50 26 L50 38 L14 38 Z"],
    trim: ["M28 8.6 L36 8.6 L36 26 L28 26 Z"], metal: [circle(15, 44, 1.6), circle(49, 44, 1.6)],
    shade: ["M34 9 Q56 10 54 42 L48 50 L40 50 Z"], cord: [{ d: "M18 29 L28 29", c: "white", w: 1.6 }],
  },
  "armor-shield": {
    main: ["M10 6 L54 6 L54 46 Q32 62 10 46 Z"],
    dark: ["M24 14 L40 14 L40 22 L24 22 Z"], order: ["main", "dark", "trim", "metal"],
    trim: ["M10 6 L54 6 L54 10 L10 10 Z"], metal: [circle(16, 14, 1.4), circle(48, 14, 1.4)],
    shade: ["M34 6 L54 6 L54 46 Q46 52 36 55 Z"], cord: [{ d: "M27 16 L33 16", c: "white", w: 1.4 }],
  },
};

// Which kinds have a closed-front or hood-down version: GARMENT_STATES in scripts/engine/garment-color.mjs.
