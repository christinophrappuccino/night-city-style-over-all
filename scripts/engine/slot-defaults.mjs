/**
 * engine/slot-defaults.mjs — make the slot model cheap (rework plan §12, R3, 2026-11-11).
 *
 * Most clothing in a world is plain CPR items with no Style Over All data, so they had no body region, layer or
 * coverage: a jacket couldn't cover a holster and the Wardrobe couldn't place it on the body. Now every worn
 * clothing item gets sensible defaults:
 *
 *   1. scSlot   — the authored one, else a guess from the item NAME (trench → coat, hoodie → overshirt, …),
 *                 else from CPR's clothing type (top → shirt, jacket → jacket, bottoms → pants, …)
 *   2. regions, layer, coverage — authored values win; the rest come from the slot's defaults
 *                 (tunables.slots.slotDefaults), so a GM only overrides the odd case.
 *
 * Pure. Explicit styleData always wins, field by field.
 */

/** CPR clothing system.type → the scSlot it most likely is. */
export const CPR_TYPE_SLOT = Object.freeze({
  top: "shirt", jacket: "jacket", bottoms: "pants", footwear: "shoes", hats: "hat",
  glasses: "glasses", mirrorshades: "mirrorshades", contactLenses: "contacts", jewelry: "necklace",
});

/** Name keywords → scSlot (first match wins; checked before the CPR type). */
export const NAME_SLOT_RULES = Object.freeze([
  // Dresses and robes first (2026-11-12): a "Coat Dress" is a dress; a "dress shirt" or "dress shoes" isn't; a
  // "Kimono-Sleeve Wrap Top" is a top.
  // A wrestling or lifting singlet is one piece over torso and thighs; a plain "singlet" is a vest top (below).
  [/\b(wrestling|lifting|weightlifting|powerlifting)\s+singlets?\b|\bleotard\b|\bnetrunn(er|ing)\b.*\bsuit\b|\bjack-?in suit\b/i, "bodysuit"],
  [/\b(pauldron|spaulder|shoulder (plate|guard|armou?r))\b/i, "pauldron"],
  [/\b(neck ?guard|port collar|data collar|neural collar|gorget)\b/i, "choker"],
  [/\b(robe|yukata|haori|dressing ?gown|bathrobe)\b|\bkimono\b(?![- ]?sleeve)/i, "robe"],
  [/\b(gown|sundress|qipao|cheongsam|romper|playsuit)\b|\bfrock\b(?!\s*coat)|\b(hanbok|ao ?dai)\b|\bdress\b(?!\s*(shirt|shoes?|pants|trousers|boots?|socks|coat|code|blues))/i, "dress"],
  [/\b(eye-?patch)\b/i, "eyepatch"],
  [/\b(piercings?|nose ?ring|lip ?ring|septum|labret|brow bar|eyebrow ring)\b/i, "piercing"],
  [/\b(arm ?warmers?|arm ?sleeves?|gauntlet sleeves?|opera sleeves?)\b/i, "armwarmers"],
  [/\b(leg ?warmers?|gaiters?)\b/i, "legwarmers"],
  [/\b(suspenders|braces)\b/i, "suspenders"],
  [/\b(apron|smock)\b/i, "apron"],
  [/\b(sari|saree|lehenga)\b/i, "sari"],
  [/\b(hakama)\b/i, "hakama"],
  [/\b(bra|bralette|brassiere|bustier|bandeau|bikini top|swim top)\b/i, "bra"],
  [/\b(underwear|briefs|boxers|boxer-?briefs|panties|knickers|thong|g-?string|trunks|lingerie)\b/i, "underwear"],
  [/\b(stockings|fishnets?|pantyhose|hosiery|tights)\b/i, "leggings"],
  [/\b(thigh-?highs?|knee-?highs?)\b(?!\s*boots?)/i, "socks"],
  [/\bgarters?\b/i, "belt"],
  [/\b(trench|duster|long ?coat|overcoat|greatcoat|coat)\b/i, "coat"],
  [/\b(cloak|poncho|serape)\b/i, "cloak"],
  [/\bcape\b/i, "cape"],
  [/\b(hoodie|hooded)\b/i, "overshirt"],
  [/\b(vest|waistcoat)\b/i, "vest"],
  [/\b(tank( ?top)?|undershirt|singlet|camisole)\b/i, "undershirt"],
  [/\b(bodysuit|jumpsuit|coveralls?|overalls|dungarees|catsuit|unitard|swimsuit|one-piece|bathing suit|wetsuit|onesie|kigurumi|hazmat|flight ?suit|boiler ?suit)\b/i, "bodysuit"],
  [/\b(respirator|gas ?mask|rebreather|smog ?mask|anti-?smog)\b/i, "respirator"],
  [/\bmask\b/i, "mask"],
  [/\b(helmet|beanie|cap|hat|fedora|beret|bandann?a|headband|tiara|crown|diadem|turban|hijab|headscarf|stetson)\b/i, "hat"],
  [/\b(gloves?|gauntlets?|mitts?)\b/i, "gloves"],
  [/\b(boots?)\b/i, "boots"],
  [/\b(socks?)\b/i, "socks"],
  [/\b(skirt)\b/i, "skirt"],
  [/\b(shorts)\b/i, "shorts"],
  [/\b(leggings|tights)\b/i, "leggings"],
  [/\b(belt|sash)\b/i, "belt"],
  [/\b(holster)\b/i, "holster"],
  [/\b(scarf|shemagh|keffiyeh|shawl|stole|pashmina|boa)\b/i, "scarf"],
  [/\b(necklace|chain|pendant|choker)\b/i, "necklace"],
  [/\b(ring)s?\b/i, "ring"],
  [/\b(watch)\b/i, "watch"],
  [/\b(bracelets?|bangles?|cuffs?|wristbands?|anklets?)\b/i, "wristband"],
  [/\b(backpack)\b/i, "backpack"],
  [/\b(bag|satchel|purse|clutch|tote|briefcase|fanny ?pack|handbag)\b/i, "bag"],
  [/\b(bow ?tie|neck ?tie|cravat)\b|\btie\b(?!-?\s*dye)/i, "tie"],
]);

/** The garment the NAME says (no authored slot, no CPR fallback), or null when the name says nothing. */
export function nameSlot(name = "") {
  for (const [re, slot] of NAME_SLOT_RULES) if (re.test(name)) return slot;
  return null;
}

/** The scSlot for an item: authored, else name guess, else CPR clothing type, else null. */
export function guessScSlot({ name = "", cprType = null, authored = null } = {}) {
  if (authored) return authored;
  for (const [re, slot] of NAME_SLOT_RULES) if (re.test(name)) return slot;
  return CPR_TYPE_SLOT[cprType] ?? null;
}

/**
 * Fill an item's slot model from the defaults. Authored fields win.
 * @param {object} sd       the item's styleData (may be {})
 * @param {object} item     { name, cprType } (cprType = CPR clothing system.type, or null for non-clothing)
 * @param {object} slotTunables  tunables.slots (needs slotDefaults)
 * @returns {object} a NEW styleData-like object with scSlot / regions / layer / coverage filled where missing,
 *                   plus `_defaulted: [fields]` listing what came from defaults
 */
export function withSlotDefaults(sd = {}, { name = "", cprType = null } = {}, slotTunables = {}) {
  const scSlot = guessScSlot({ name, cprType, authored: sd.scSlot });
  const def = (slotTunables.slotDefaults ?? {})[scSlot];
  if (!def) return sd;
  const out = { ...sd };
  const filled = [];
  if (!sd.scSlot) { out.scSlot = scSlot; filled.push("scSlot"); }
  const hasRegions = (Array.isArray(sd.regions) && sd.regions.length) || sd.region || sd.anchoredTo;
  if (!hasRegions && def.regions?.length) { out.regions = [...def.regions]; filled.push("regions"); }
  if (!Number.isFinite(sd.layer) && Number.isFinite(def.layer)) { out.layer = def.layer; filled.push("layer"); }
  if (!sd.coverage && def.coverage) { out.coverage = def.coverage; filled.push("coverage"); }
  if (filled.length) out._defaulted = filled;
  return out;
}

/** Body zones the Wardrobe shows, in order, with the regions each gathers. */
export const BODY_ZONES = Object.freeze([
  { key: "head", label: "Head", regions: ["head"], icon: "fa-hat-cowboy" },
  { key: "face", label: "Face & eyes", regions: ["face", "eyes"], icon: "fa-glasses" },
  { key: "neck", label: "Neck", regions: ["neck"], icon: "fa-gem" },
  { key: "torso", label: "Torso", regions: ["torso", "back"], icon: "fa-shirt" },
  { key: "arms", label: "Arms & hands", regions: ["arms", "hands"], icon: "fa-hand" },
  { key: "waist", label: "Waist", regions: ["waist"], icon: "fa-grip-lines" },
  { key: "legs", label: "Legs", regions: ["legs"], icon: "fa-person-walking" },
  { key: "feet", label: "Feet", regions: ["feet"], icon: "fa-shoe-prints" },
  { key: "other", label: "Accessories", regions: ["accessory"], icon: "fa-tag" },
]);

/** The zone an item belongs in: its first region that maps to a zone (outerwear sorts by its torso). */
export function zoneOf(regions = []) {
  for (const z of BODY_ZONES) if (regions.some((r) => z.regions.includes(r))) return z.key;
  return "other";
}
