/**
 * checks/garment-color.mjs — R3 / plan §13: garment icons and automatic colour.
 */

import { garmentColors, garmentKind, isGenericIcon, jitter, GARMENT_ICON } from "../../../scripts/engine/garment-color.mjs";
import { readdirSync } from "node:fs";

export default function garmentColorChecks() {
  const files = new Set(readdirSync("icons/garments").map((f) => f.replace(/\.svg$/, "")));
  const missing = [...new Set(Object.values(GARMENT_ICON))].filter((k) => !files.has(k));
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const isBlue = (h) => { const [r, , b] = rgb(h); return b > r + 40; };
  const isDark = (h) => rgb(h).reduce((a, v) => a + v, 0) < 180;
  return [
    {
      name: "garments — every slot's icon file exists",
      actual: missing,
      expected: [],
    },
    {
      name: "garments — colour from authored, then name, then faction palette, then CPR style",
      actual: {
        authored: garmentColors({ name: "Black Jeans", authored: { primary: "#123456" } }).primary,
        jeansBlue: isBlue(garmentColors({ id: "a", name: "Old Jeans" }).primary),
        blackJeansDark: isDark(garmentColors({ id: "a", name: "Black Jeans" }).primary),
        black: garmentColors({ id: "a", name: "Black Jeans" }).source,
        faction: garmentColors({ id: "a", name: "Bomber", palette: ["#ff0033", "#111111"] }).source,
        style: garmentColors({ id: "a", name: "Bomber", cprStyle: "urbanFlash" }).source,
        none: garmentColors({ id: "a", name: "Thing" }).source,
      },
      expected: { authored: "#123456", jeansBlue: true, blackJeansDark: true, black: "name", faction: "faction", style: "style", none: "default" },
    },
    {
      name: "garments — two plain tees differ slightly (stable per item)",
      actual: {
        differ: garmentColors({ id: "tee-1", name: "Tee", cprStyle: "genericChic" }).primary !== garmentColors({ id: "tee-2", name: "Tee", cprStyle: "genericChic" }).primary,
        stable: garmentColors({ id: "tee-1", name: "Tee" }).primary === garmentColors({ id: "tee-1", name: "Tee" }).primary,
        inRange: [jitter("x"), jitter("y"), jitter("")].every((j) => j >= -1 && j <= 1),
      },
      expected: { differ: true, stable: true, inRange: true },
    },
    {
      name: "garments — only generic CPR/Foundry icons get replaced",
      actual: [
        isGenericIcon("systems/cyberpunk-red-core/icons/compendium/clothing/generic_top.svg"),
        isGenericIcon("icons/svg/item-bag.svg"),
        isGenericIcon(""),
        isGenericIcon("worlds/demiurge/art/byte-jacket.webp"),
        garmentKind("coat"), garmentKind("nonsense"),
      ],
      expected: [true, true, true, false, "coat", null],
    },
  ];
}
