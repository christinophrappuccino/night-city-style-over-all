/**
 * checks/garment-color.mjs — R3 / plan §13: garment icons and automatic colour.
 */

import { garmentColors, garmentKind, isGenericIcon, jitter, GARMENT_ICON, GARMENT_VARIANTS } from "../../../scripts/engine/garment-color.mjs";
import { guessScSlot } from "../../../scripts/engine/slot-defaults.mjs";
import { readdirSync, existsSync } from "node:fs";
import { recolorSvgText } from "../../../scripts/services/icon-color.mjs";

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
    {
      name: "garments — every garment has its own icon in both looks; tees by name",
      actual: {
        missing: [...Object.values(GARMENT_ICON), ...GARMENT_VARIANTS.map((v) => v[2])].filter((k) => !["icons/garments", "icons/garments-detailed"].every((dir) => existsSync(`${dir}/${k}.svg`))),
        tee: [garmentKind("shirt", "Teal crew-neck shirt"), garmentKind("shirt", "Oxford shirt"), garmentKind("undershirt", "Ribbed tank")],
        shades: recolorSvgText('<path fill="#FF00FF"/><path fill="#FFFF00"/><path stroke="#00FF00"/>', { primary: "#cc0000", accent: "#111111" }).svg.includes("#ffff00") === false,
      },
      expected: { missing: [], tee: ["tee", "shirt", "tank"], shades: true },
    },
    {
      name: "garments — dresses, robes and underthings are their own garments, and names pick the variant icon",
      actual: Object.fromEntries([
        ["Column Gown", "top"], ["T-shirt dress", "top"], ["Firebird Track Dress", "top"], ["Black Dress Shirt", "top"], ["Barocco Robe", "jacket"],
        ["Silk kimono", "jacket"], ["Kimono-Sleeve Wrap Top", "top"], ["Lace bralette", "top"], ["Silk boxers", "bottoms"], ["Fishnet stockings", "bottoms"],
        ["Garter belt", "jewelry"], ["Studded belt", "jewelry"], ["Leather biker jacket", "jacket"], ["Rescue Recon Parka", "jacket"], ["Lab coat", "jacket"],
        ["Cropped tee", "top"], ["Cargo pants", "bottoms"], ["Stiletto heels", "footwear"], ["Knee-high boots", "footwear"], ["Black beanie", "hats"],
        ["Ball cap", "hats"], ["Tactical goggles", "glasses"], ["Oni mask", "jewelry"], ["Gold hoop earrings", "jewelry"], ["Dog tags", "jewelry"],
        ["Leather clutch", "jewelry"], ["Fingerless gloves", "jewelry"], ["Bow tie", "jewelry"], ["Plain tee", "top"],
      ].map(([n, t]) => [n, garmentKind(guessScSlot({ name: n, cprType: t }), n)])),
      expected: {
        "Column Gown": "dress-gown", "T-shirt dress": "dress-shirt", "Firebird Track Dress": "dress-track", "Black Dress Shirt": "shirt", "Barocco Robe": "robe",
        "Silk kimono": "robe-kimono", "Kimono-Sleeve Wrap Top": "shirt", "Lace bralette": "bra-bralette", "Silk boxers": "underwear-boxers", "Fishnet stockings": "leggings-stockings",
        "Garter belt": "belt-garter", "Studded belt": "belt-studded", "Leather biker jacket": "jacket-biker", "Rescue Recon Parka": "coat-parka", "Lab coat": "coat-lab",
        "Cropped tee": "top-crop", "Cargo pants": "pants-cargo", "Stiletto heels": "shoes-heels", "Knee-high boots": "boots-heeled", "Black beanie": "hat-beanie",
        "Ball cap": "hat-cap", "Tactical goggles": "glasses-goggles", "Oni mask": "mask-oni", "Gold hoop earrings": "earrings", "Dog tags": "dogtags",
        "Leather clutch": "bag-clutch", "Fingerless gloves": "gloves-fingerless", "Bow tie": "tie-bowtie", "Plain tee": "tee",
      },
    },
    {
      name: "garments — the description gives colours when the name doesn't, and the trim when it does",
      actual: {
        boots: garmentColors({ id: "b", name: "Firenze Fleet Boots", description: "Sleek black boots with glowing red soles", cprStyle: "urbanFlash", jitterAmount: 0 }),
        named: garmentColors({ id: "p", name: "Black cargo pants", description: "with red stitching", jitterAmount: 0 }).accent,
        plain: garmentColors({ id: "x", name: "Plain tee", description: "", cprStyle: "genericChic" }).source,
      },
      expected: { boots: { primary: "#25282e", accent: "#b3263a", source: "description" }, named: "#b3263a", plain: "style" },
    },
  ];
}
