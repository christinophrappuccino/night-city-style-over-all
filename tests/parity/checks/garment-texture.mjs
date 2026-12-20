/**
 * checks/garment-texture.mjs — 2026-11-12: patterns and materials from words, corner badges, worn states (closed
 * fronts, hoods down) and armour icons. Every icon these name exists in both looks.
 */

import { existsSync } from "node:fs";
import { textureFor, textureSvg, badgesSvg, composeIcon, iconTag, PATTERN_WORDS, MATERIAL_WORDS } from "../../../scripts/engine/garment-texture.mjs";
import { GARMENT_PATTERNS, GARMENT_MATERIALS } from "../../../scripts/constants.mjs";
import { stateKind, armorKind, GARMENT_STATES, garmentKind, GARMENT_ICON } from "../../../scripts/engine/garment-color.mjs";
import { guessScSlot } from "../../../scripts/engine/slot-defaults.mjs";

const both = (k) => existsSync(`icons/garments/${k}.svg`) && existsSync(`icons/garments-detailed/${k}.svg`);

export default function garmentTextureChecks() {
  const tex = (name, description = "") => { const t = textureFor({ name, description }); return [t.pattern, t.material].filter(Boolean).join("+") || "none"; };
  const svg = '<svg viewBox="0 0 64 64"><defs><clipPath id="m"><path d="M0 0H64V64H0Z"/></clipPath></defs><!--ncsoa-pattern--><path d="M1 1"/></svg>';
  const composed = composeIcon(svg, { texture: { pattern: "camo", material: "leather" }, colors: { primary: "#556b2f", accent: "#c0a070" }, badges: { condition: "bloodied", faction: "#cc0000" } });
  const states = [...GARMENT_STATES.closed.map((k) => `${k}--closed`), ...GARMENT_STATES.down.map((k) => `${k}--down`)];
  const armour = ["Kevlar® (Body)", "Light Armorjack (Head)", "Medium Armorjack (Body)", "Heavy Armorjack (Body)", "Flak (Body)", "Metalgear® (Body)", "Bodyweight Suit", "Leathers (Body)", "Bullet Proof Shield", "The Indestructible Hoodie", "Kami Mask (Head LAJ)"];
  return [
    {
      name: "texture — the name (then the description) gives a pattern and a material",
      actual: {
        camoLeather: tex("Camo leather jacket"), flannel: tex("Red flannel shirt"), ripped: tex("Ripped black jeans"), latex: tex("PVC catsuit"),
        fishnet: tex("Fishnet stockings"), fromDesc: tex("Night Jacket", "A sequinned jacket in leopard print"), plain: tex("Grey tee"),
        holo: tex("Holographic raincoat"), tweed: tex("Ivory Tweed Dress"),
      },
      expected: { camoLeather: "camo+leather", flannel: "plaid", ripped: "distressed+denim", latex: "latex", fishnet: "mesh", fromDesc: "animal+sequins", plain: "none", holo: "holo", tweed: "tweed" },
    },
    {
      name: "texture — layers sit in the pattern slot inside the main shape; badges go on top",
      actual: {
        slotFilled: !composed.includes("<!--ncsoa-pattern-->") && composed.includes('clip-path="url(#m)"'),
        bloodDrop: composed.includes("#d81e2c"), factionDot: composed.includes('fill="#cc0000"'),
        empty: textureSvg({}, {}) === "" && badgesSvg({}) === "",
        tag: iconTag({ texture: { pattern: "camo", material: "leather" }, badges: { condition: "worn", tailored: true, brand: true, faction: "#cc0000" }, state: null }),
      },
      expected: { slotFilled: true, bloodDrop: true, factionDot: true, empty: true, tag: "camo-leather-worn-t-b-fcc0000" },
    },
    {
      name: "worn states — closed fronts and hoods down, and their icons exist",
      actual: {
        jacketClosed: stateKind("jacket", "closed"), jacketOpen: stateKind("jacket", "open"), robe: stateKind("robe", "closed"),
        hoodDown: stateKind("hoodie", "lowered"), tee: stateKind("tee", "closed"), missing: states.filter((k) => !both(k)),
      },
      expected: { jacketClosed: "jacket--closed", jacketOpen: "jacket", robe: "robe--closed", hoodDown: "hoodie--down", tee: "tee", missing: [] },
    },
    {
      name: "armour — the name or the CPR type picks the icon, and every armour icon exists",
      actual: { kinds: armour.map((n) => armorKind({ name: n })), missing: [...new Set(armour.map((n) => armorKind({ name: n })))].filter((k) => !both(k)) },
      expected: {
        kinds: ["armor-kevlar", "armor-helmet", "armor-mediumjack", "armor-heavyjack", "armor-flak", "armor-metalgear", "armor-bodyweight", "armor-leathers", "armor-shield", "hoodie", "mask"],
        missing: [],
      },
    },
    {
      name: "more garments — eyepatch, piercing, warmers, suspenders, apron, sari, hakama; and the third batch of variants",
      actual: Object.fromEntries([
        ["Leather eyepatch", "glasses"], ["Septum piercing", "jewelry"], ["Fishnet arm warmers", "jewelry"], ["Neon leg warmers", "footwear"], ["Red suspenders", "jewelry"],
        ["Bartender's apron", "jacket"], ["Silk sari", "top"], ["Hakama", "bottoms"], ["Varsity jacket", "jacket"], ["Plate carrier vest", "top"],
        ["Hi-vis vest", "top"], ["Netrunner bodysuit", "top"], ["Cowboy hat", "hats"], ["Hard hat", "hats"], ["Platform sneakers", "footwear"],
        ["Rollerblades", "footwear"], ["Poncho", "jacket"], ["Fur stole", "jewelry"], ["Tutu skirt", "bottoms"], ["Cyberdeck sling bag", "jewelry"],
        ["Hawaiian shirt", "top"], ["Baggy jeans", "bottoms"], ["Swimsuit", "top"], ["Hanbok", "top"],
      ].map(([n, t]) => [n, garmentKind(guessScSlot({ name: n, cprType: t }), n)])),
      expected: {
        "Leather eyepatch": "eyepatch", "Septum piercing": "piercing", "Fishnet arm warmers": "armwarmers", "Neon leg warmers": "legwarmers", "Red suspenders": "suspenders",
        "Bartender's apron": "apron", "Silk sari": "sari", "Hakama": "hakama", "Varsity jacket": "jacket-varsity", "Plate carrier vest": "vest-tactical",
        "Hi-vis vest": "vest-hivis", "Netrunner bodysuit": "bodysuit-netrunner", "Cowboy hat": "hat-cowboy", "Hard hat": "hat-hardhat", "Platform sneakers": "shoes-platform",
        "Rollerblades": "shoes-skates", "Poncho": "cloak-poncho", "Fur stole": "scarf-stole", "Tutu skirt": "skirt-tutu", "Cyberdeck sling bag": "bag-deck",
        "Hawaiian shirt": "top-hawaiian", "Baggy jeans": "pants-baggy", "Swimsuit": "bodysuit-swimsuit", "Hanbok": "dress-hanbok",
      },
    },
    { name: "more garments — every garment's icon exists in both looks", actual: Object.values(GARMENT_ICON).filter((k) => !both(k)), expected: [] },
    {
      name: "cyber batch — netrunner cuts, leotard, singlet, cropped and techwear jackets, chrome cuts, pauldron, gauntlet, neck guard",
      actual: Object.fromEntries([
        ["Netrunner suit", "top"], ["Netrunner leotard", "top"], ["Leotard netrunner bodysuit", "top"], ["Netrunner suit, shorts cut", "top"], ["Sleeveless netrunner suit", "top"],
        ["Black leotard", "top"], ["Wrestling singlet", "top"], ["Cotton singlet", "top"], ["Cropped high-collar jacket", "jacket"], ["High-collar jacket", "jacket"],
        ["Techwear jacket", "jacket"], ["Techwear cargo pants", "bottoms"], ["One-sleeve top", "top"], ["Backless dress", "top"], ["Chrome pauldron", "jewelry"],
        ["Cyber gauntlet", "jewelry"], ["Neck guard", "jewelry"], ["Neural headband", "hats"],
      ].map(([n, t]) => [n, garmentKind(guessScSlot({ name: n, cprType: t }), n)])),
      expected: {
        "Netrunner suit": "bodysuit-netrunner", "Netrunner leotard": "bodysuit-netrunner-leotard", "Leotard netrunner bodysuit": "bodysuit-netrunner-leotard",
        "Netrunner suit, shorts cut": "bodysuit-netrunner-short", "Sleeveless netrunner suit": "bodysuit-netrunner-sleeveless",
        "Black leotard": "bodysuit-leotard", "Wrestling singlet": "bodysuit-singlet", "Cotton singlet": "tank", "Cropped high-collar jacket": "jacket-cropped",
        "High-collar jacket": "jacket-highcollar", "Techwear jacket": "jacket-techwear", "Techwear cargo pants": "pants-techwear", "One-sleeve top": "top-onesleeve",
        "Backless dress": "top-backless", "Chrome pauldron": "pauldron", "Cyber gauntlet": "gloves-gauntlet", "Neck guard": "choker-neckguard", "Neural headband": "hat-neuralband",
      },
    },
    {
      name: "texture — cyber patterns and materials; descriptions don't misfire; the Style tab wins",
      actual: {
        opticamo: tex("Optical camo cloak"), hazard: tex("Hazard-stripe vest"), carbon: tex("Carbon fibre jacket"), smart: tex("Smart fabric hoodie"),
        reflective: tex("Reflective ripstop jacket"), glitch: tex("Glitch print tee"),
        prose: tex("Grey tee", "Easily spotted in a crowd; a quick check shows he's torn between jobs and shows off his chrome. Pairs with jeans and lace-up boots."),
        laceUp: tex("Lace-up boots"),
        authored: textureFor({ name: "Camo jacket", authored: { pattern: "none", material: "latex" } }),
        keys: { patterns: GARMENT_PATTERNS.filter((k) => !PATTERN_WORDS.some(([w]) => w === k)), materials: GARMENT_MATERIALS.filter((k) => !MATERIAL_WORDS.some(([w]) => w === k)) },
      },
      expected: {
        opticamo: "opticamo", hazard: "hazard", carbon: "carbon", smart: "smart", reflective: "reflective", glitch: "glitch",
        prose: "none", laceUp: "none", authored: { pattern: null, material: "latex" }, keys: { patterns: [], materials: [] },
      },
    },
  ];
}
