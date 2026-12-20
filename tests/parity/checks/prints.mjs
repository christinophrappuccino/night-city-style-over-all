/**
 * checks/prints.mjs — chest prints on garment icons (2026-12-13, engine/garment-prints.mjs).
 *  1. the constants list mirrors the drawings; every drawing is well-formed SVG;
 *  2. a print only comes from the Style tab (never from words), and joins the texture + icon tag;
 *  3. with the pattern "graphic", the print replaces the default glyph; the print colour keeps contrast.
 */

import { GARMENT_PRINTS } from "../../../scripts/constants.mjs";
import { PRINTS, PRINT_KEYS, printSvg, printColor } from "../../../scripts/engine/garment-prints.mjs";
import { textureFor, textureSvg, iconTag } from "../../../scripts/engine/garment-texture.mjs";

const balanced = (s) => {
  const open = (s.match(/<(g|path|circle|rect|ellipse)\b[^>]*[^/]>/g) ?? []).filter((t) => t.startsWith("<g")).length;
  const close = (s.match(/<\/g>/g) ?? []).length;
  return open === close && !s.includes("undefined") && !s.includes("NaN");
};

export default function printChecks() {
  const bad = PRINT_KEYS.filter((k) => !balanced(printSvg(k, { primary: "#1a1a1a", accent: "#f2c400" })));
  const glyphLine = "M22 18 H42"; // the plain graphic pattern's default glyph
  return [
    {
      name: "prints — constants mirror the drawings; every print draws clean SVG with a label and group",
      actual: {
        mirror: GARMENT_PRINTS.join() === PRINT_KEYS.join(), count: PRINT_KEYS.length >= 40, bad,
        labelled: Object.values(PRINTS).every((p) => p.label && p.group), unknown: printSvg("nope"),
      },
      expected: { mirror: true, count: true, bad: [], labelled: true, unknown: "" },
    },
    {
      name: "prints — only from the Style tab; join the texture and the icon tag",
      actual: {
        fromWords: textureFor({ name: "Brass Lotus Skull Star Tee" }).print ?? null,
        authored: textureFor({ name: "Tee", authored: { print: "skull" } }).print,
        junk: textureFor({ name: "Tee", authored: { print: "notAPrint" } }).print ?? null,
        tag: iconTag({ texture: { pattern: "graphic", material: null, print: "skull" } }),
        noPrintTag: iconTag({ texture: { pattern: "graphic", material: null } }),
      },
      expected: { fromWords: null, authored: "skull", junk: null, tag: "graphic-pskull", noPrintTag: "graphic" },
    },
    {
      name: "prints — replace the graphic glyph; keep contrast; dark prints knock out their details",
      actual: {
        graphicAlone: textureSvg({ pattern: "graphic" }, {}).includes(glyphLine),
        graphicWithPrint: textureSvg({ pattern: "graphic", print: "heart" }, {}).includes(glyphLine),
        stripesKept: textureSvg({ pattern: "stripes", print: "heart" }, { primary: "#111111", accent: "#ff0000" }).includes("<rect"),
        accentKept: printColor("#111111", "#f2c400"),
        darkOnDark: printColor("#111111", "#1a1a1a"),
        lightOnLight: printColor("#f2f2f2", "#ffffff"),
        knockout: printSvg("skull", { primary: "#c1121f", accent: "#111111" }).includes('fill="#c1121f"'),
      },
      expected: { graphicAlone: true, graphicWithPrint: false, stripesKept: true, accentKept: "#f2c400", darkOnDark: "#f2f2f2", lightOnLight: "#141414", knockout: true },
    },
  ];
}
