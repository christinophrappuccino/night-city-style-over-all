/**
 * make-macro-icons.mjs — colour the macros' garment icons (2026-12-13).
 *
 *   node tools/make-macro-icons.mjs
 *
 * For each packs-src/<pack>/*.js macro with an `//@ icon:` line, takes icons/garments-detailed/<icon>.svg, swaps its
 * placeholder colours for the macro's tint (player cyan, GM orange; MACRO_TINTS) with the module's own recolour
 * (services/icon-color.mjs recolorSvgText), and writes icons/macros/<file>.svg. Commit the results: they ship.
 */

import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { macroDocFromSource, macroIconPath, MACRO_TINTS } from "./macro-pack.mjs";
import { recolorSvgText } from "../scripts/services/icon-color.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(root, "packs-src");
mkdirSync(join(root, "icons", "macros"), { recursive: true });

let n = 0;
for (const pack of readdirSync(SRC).filter((d) => statSync(join(SRC, d)).isDirectory())) {
  for (const file of readdirSync(join(SRC, pack)).filter((f) => f.endsWith(".js"))) {
    const doc = macroDocFromSource(readFileSync(join(SRC, pack, file), "utf8"), file);
    const { icon, tint } = doc.flags["night-city-style-over-all"];
    if (!icon) continue;
    const base = readFileSync(join(root, "icons", "garments-detailed", `${icon}.svg`), "utf8")
      .replace("<!--ncsoa-pattern-->", "");
    const { svg } = recolorSvgText(base, MACRO_TINTS[tint]);
    writeFileSync(join(root, macroIconPath(file)), svg);
    n++;
  }
}
console.log(`${n} macro icon(s) → icons/macros/`);
