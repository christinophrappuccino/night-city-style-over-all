/**
 * engine/garment-color.mjs — an icon and a colour for every piece of clothing (plan §13, R3, 2026-11-11).
 *
 * CPR ships one generic icon per clothing type, so every top looks the same. Each garment now gets the module's
 * own icon for its kind (icons/garments/<kind>.svg, drawn with the recolour sentinels: #FF00FF main, #00FFFF trim)
 * and an automatic colour:
 *   1. the item's authored colours (Style tab) — always win
 *   2. colour words in the name ("black jeans", "denim", "gold", "leather" …)
 *   3. the faction it reads as (that faction's palette)
 *   4. the CPR clothing style (Urban Flash → neon, Businesswear → charcoal …)
 * plus a small per-item shade shift, so two plain tees aren't identical. Pure.
 */

/** scSlot → icon file (icons/garments/<kind>.svg, or icons/garments-detailed/). Every garment its own (2026-11-12). */
export const GARMENT_ICON = Object.freeze({
  undershirt: "tank", shirt: "shirt", bodysuit: "bodysuit", harness: "harness",
  overshirt: "hoodie", hood: "hood",
  jacket: "jacket", coat: "coat", cloak: "cloak", cape: "cape",
  vest: "vest", dress: "dress", robe: "robe", bra: "bra", underwear: "underwear",
  eyepatch: "eyepatch", piercing: "piercing", armwarmers: "armwarmers", legwarmers: "legwarmers", suspenders: "suspenders",
  apron: "apron", sari: "sari", hakama: "hakama", pauldron: "pauldron",
  pants: "pants", leggings: "leggings", kilt: "kilt", skirt: "skirt", shorts: "shorts",
  socks: "socks", shoes: "shoes", boots: "boots",
  hat: "hat",
  glasses: "glasses", contacts: "contacts", mirrorshades: "mirrorshades",
  mask: "mask", veil: "veil", respirator: "respirator", makeup: "makeup",
  gloves: "gloves", wristband: "wristband", watch: "watch", ring: "ring", nails: "nails",
  necklace: "necklace", choker: "choker", chain: "chain", tie: "tie", scarf: "scarf",
  pin: "pin", badge: "badge", patch: "patch", charm: "charm",
  belt: "belt", sash: "sash", holster: "holster",
  bag: "bag", backpack: "backpack",
  implantCover: "implantCover",
});
/**
 * How it's worn, drawn (2026-11-12): kinds with a closed-front version (<kind>--closed.svg, used when the piece is worn
 * "closed") and a hood-down version (<kind>--down.svg, used when it's "lowered"). tools/make-garment-icons.mjs draws them.
 */
export const GARMENT_STATES = Object.freeze({
  closed: ["jacket", "coat", "robe", "shirt", "jacket-bomber", "coat-duster", "coat-lab", "coat-raincoat", "top-cardigan", "top-hawaiian", "jacket-varsity", "armor-leathers"],
  down: ["hoodie", "hoodie-zip", "coat-parka", "coat-raincoat"],
});
/** The icon for a kind as it's worn: the closed or hood-down version when there is one. */
export function stateKind(kind, wearMode) {
  if (!kind || !wearMode) return kind;
  if (wearMode === "closed" && GARMENT_STATES.closed.includes(kind)) return `${kind}--closed`;
  if (wearMode === "lowered" && GARMENT_STATES.down.includes(kind)) return `${kind}--down`;
  return kind;
}

/**
 * Armour (2026-11-12): CPR's armour items get an icon too. A name that says what it looks like wins (a hoodie, a
 * mask, a helmet); otherwise its CPR armour type, from the name or the stock icon it was made from.
 */
export function armorKind({ name = "", img = "", location = "" } = {}) {
  const n = `${name} ${String(img).split("/").pop()}`.toLowerCase();
  if (/\bshield\b/.test(n)) return "armor-shield";
  if (/\b(head)\b|_head\.|helm(et)?\b|\bhelmet\b/.test(n) || /head/i.test(location)) return /\bmask\b/.test(n) ? "mask" : /\b(hat|cap|beanie)\b/.test(n) ? "hat" : "armor-helmet";
  if (/\b(hoodie|hooded)\b/.test(n)) return "hoodie";
  if (/\b(coat|trench|duster)\b/.test(n)) return "coat";
  if (/\b(quilt|poncho|cloak)\b/.test(n)) return "cloak";
  if (/\bbodyweight\b/.test(n)) return "armor-bodyweight";
  if (/\bmetalgear\b/.test(n)) return "armor-metalgear";
  if (/\bflak\b/.test(n)) return "armor-flak";
  if (/heavy[- ]?armorjack/.test(n)) return "armor-heavyjack";
  if (/medium[- ]?armorjack/.test(n)) return "armor-mediumjack";
  if (/light[- ]?armorjack|armorjack/.test(n)) return "armor-lightjack";
  if (/\bleathers?\b/.test(n)) return "armor-leathers";
  if (/\b(vest|kevlar)\b|kevlar_/.test(n)) return "armor-kevlar";
  return "armor-lightjack";
}

/** The two looks the GM can pick (world setting garmentIconStyle) and their folders. */
export const GARMENT_ICON_LOOKS = Object.freeze({ detailed: "icons/garments-detailed", flat: "icons/garments" });
// A shirt or undershirt the name calls a tee reads better as a tee.
const TEE_WORDS = /\b(tee|t-?shirt|crew-?neck|graphic|jersey|polo)\b/i;

/** Name words → colour (first match wins: colour words, then materials — "black jeans" is black). */
export const NAME_COLORS = Object.freeze([
  [/\bnavy\b/i, "#1f2f55"],
  [/\b(black|noir|onyx|jet)\b/i, "#25282e"],
  [/\b(white|ivory|pearl)\b/i, "#e9edf2"],
  [/\b(grey|gray|ash|slate)\b/i, "#7b8494"],
  [/\b(silver|chrome|steel)\b/i, "#c0c7d0"],
  [/\bgold(en)?\b/i, "#d4af37"],
  [/\b(maroon|burgundy|wine)\b/i, "#6e1b2a"],
  [/\b(red|crimson|scarlet)\b/i, "#b3263a"],
  [/\b(pink|rose|magenta)\b/i, "#e85fa3"],
  [/\b(purple|violet|plum)\b/i, "#7b4fc9"],
  [/\b(teal)\b/i, "#1f8a8a"],
  [/\b(cyan|aqua)\b/i, "#22c4e0"],
  [/\b(blue|cobalt|azure)\b/i, "#2d6cdf"],
  [/\b(olive|army|military)\b/i, "#6b7a3a"],
  [/\b(camo|camouflage)\b/i, "#5c6b45"],
  [/\b(green|emerald|jade)\b/i, "#3d8b4f"],
  [/\b(neon|glow)\b/i, "#39ff14"],
  [/\b(yellow|lemon|amber)\b/i, "#e3c43a"],
  [/\b(orange|rust)\b/i, "#e07b24"],
  // Materials, after the colour words.
  [/\b(denim|jeans?)\b/i, "#2f4a7a"],
  [/\b(khaki|tan|beige|sand)\b/i, "#b59b6a"],
  [/\b(brown|leather|suede|leathers)\b/i, "#5a3a26"],
  [/\b(kevlar|tactical|armou?r(ed)?)\b/i, "#3d4450"],
]);

/** CPR clothing style → [main, trim]. */
export const STYLE_COLORS = Object.freeze({
  genericChic: ["#6b7b8c", "#c9d2dc"],
  leisurewear: ["#4a7fb5", "#e9edf2"],
  businesswear: ["#2b3340", "#9aa6b8"],
  highFashion: ["#f0f0f0", "#d4af37"],
  urbanFlash: ["#ff2a6d", "#00e5ff"],
  asiaPop: ["#ff6fae", "#6fe0ff"],
  bohemian: ["#b5703c", "#e0c070"],
  bagLadyChic: ["#7a6f5a", "#9b8f75"],
  gangColors: ["#b3263a", "#1c1c1c"],
  nomadLeathers: ["#6b4a2f", "#c0a070"],
});

const DEFAULT_COLORS = ["#6b7b8c", "#c9d2dc"];

/** Is this one of CPR's (or Foundry's) generic placeholder icons, safe to replace? */
export function isGenericIcon(img) {
  if (!img) return true;
  // Our own saved icons (ncsoa-icons/) count too: they're redrawn from the source when the look or colours change.
  // CPR's stock armour icons (one per armour type) count as generic too (2026-11-12), so armour can follow its name.
  return /\/icons\/compendium\/clothing\/generic_/i.test(img) || /\/icons\/compendium\/armor\//i.test(img) || /^icons\/svg\//i.test(img) || /mystery-man|item-bag/i.test(img) || /(^|\/)ncsoa-icons\//i.test(img);
}

/** The garment icon kind for a slot, or null when there's no good match (keep CPR's icon). */
/**
 * Name-picked icon variants (2026-11-12): [the base icons they apply to, the words, the icon]. First match wins, so
 * the more specific words come first ("T-shirt dress" is a shirt dress before it's anything else).
 */
const JEWELLERY = ["necklace", "choker", "chain", "ring", "charm", "pin", "badge", "patch", "wristband", "watch"];
const TOPS = ["shirt", "tee", "tank"];
export const GARMENT_VARIANTS = Object.freeze([
  // dresses and robes
  [["dress"], /\b(ao ?dai|áo dài)\b/i, "dress-aodai"],
  [["dress"], /\bhanbok\b/i, "dress-hanbok"],
  [["dress"], /\b(qipao|cheongsam)\b/i, "dress-qipao"],
  [["dress"], /\b(shirt-?dress|shirt dress|coat ?dress|button)/i, "dress-shirt"],
  [["dress"], /\bwrap\b/i, "dress-wrap"],
  [["dress"], /\b(track|sport|athletic|tennis|jersey)\b/i, "dress-track"],
  [["dress"], /\b(sweater|knit|jumper)\b/i, "dress-sweater"],
  [["dress"], /\bcut-?outs?\b/i, "dress-cutout"],
  [["dress"], /\b(slip|negligee|nightie|nightgown|chemise|babydoll|camisole)\b/i, "dress-slip"],
  [["dress"], /\b(gown|evening|maxi|column|ball|floor-?length|mermaid|bridal)\b/i, "dress-gown"],
  [["dress"], /\b(cocktail|skater|party|flared?|fit[- ]and[- ]flare|prom)\b/i, "dress-cocktail"],
  [["dress"], /\b(sundress|sun dress|summer|flora|floral|boho|peasant)\b/i, "dress-sun"],
  [["dress"], /\b(bodycon|mini|sheath|tube|bandage|romper|playsuit)\b/i, "dress-bodycon"],
  [["robe"], /\b(kimono|yukata|haori)\b/i, "robe-kimono"],
  // underthings
  [["bra"], /\b(bikini|swim ?top|triangle top)\b/i, "bra-bikini"],
  [["bra"], /\b(bustier|corset|longline|bandeau)\b/i, "bra-bustier"],
  [["bra"], /\b(sports?|athletic|racerback|gym)\b/i, "bra-sports"],
  [["bra"], /\b(bralette|triangle|lace)\b/i, "bra-bralette"],
  [["underwear"], /\b(thong|g-?string)\b/i, "underwear-thong"],
  [["underwear"], /\bboxers?\b(?!\s*-?briefs)|\btrunks\b/i, "underwear-boxers"],
  [["underwear"], /\b(panties|knickers|lace|cheeky|bikini|lingerie|hipsters?)\b/i, "underwear-panties"],
  [["leggings"], /\b(stockings|fishnets?|pantyhose|hosiery|tights)\b/i, "leggings-stockings"],
  [["socks"], /\b(thigh-?highs?|knee-?highs?|over-?the-?knee)\b/i, "socks-thighhigh"],
  // belts
  [["belt"], /\bgarters?\b/i, "belt-garter"],
  [["belt"], /\b(utility|tactical|pouch|duty|tool|ammo)\b/i, "belt-utility"],
  [["belt"], /\b(stud(ded|s)?|spiked?|rivet(ed)?|punk)\b/i, "belt-studded"],
  // jackets and coats
  [["jacket", "coat"], /\b(techwear|tech-wear|strapped|tactical streetwear)\b/i, "jacket-techwear"],
  [["jacket"], /\b(cropped|crop)\b/i, "jacket-cropped"],
  [["jacket", "coat"], /\b(high[- ]collar(ed)?|stand[- ]collar|mandarin collar|funnel[- ]neck)\b/i, "jacket-highcollar"],
  [["jacket", "coat"], /\b(parka|anorak)\b/i, "coat-parka"],
  [["jacket", "coat"], /\b(raincoat|rain ?coat|slicker|mackintosh)\b/i, "coat-raincoat"],
  [["jacket"], /\b(varsity|letterman|baseball jacket)\b/i, "jacket-varsity"],
  [["jacket"], /\b(military|field jacket|m-?65|army jacket|combat jacket|fatigues?)\b/i, "jacket-military"],
  [["jacket"], /\b(bolero|shrug)\b/i, "jacket-bolero"],
  [["vest"], /\b(tactical vest|plate carrier|chest rig|load-?bearing|ballistic vest)\b/i, "vest-tactical"],
  [["vest"], /\b(hi-?vis|high-?vis(ibility)?|safety vest|reflective)\b/i, "vest-hivis"],
  [["vest"], /\b(puffer|down vest|quilted|gilet)\b/i, "vest-puffer"],
  [["vest"], /\b(waistcoat|suit vest|three-piece)\b/i, "vest-waistcoat"],
  [["jacket"], /\bbomber\b/i, "jacket-bomber"],
  [["jacket"], /\b(blazer|suit jacket|sport ?coat|tux(edo)?|dinner jacket)\b/i, "jacket-blazer"],
  [["jacket"], /\b(biker|moto(rcycle)?|perfecto|rider)\b/i, "jacket-biker"],
  [["jacket"], /\b(denim|jean jacket|trucker)\b/i, "jacket-denim"],
  [["jacket"], /\b(puffer|puffy|down jacket|quilted|padded)\b/i, "jacket-puffer"],
  [["jacket"], /\b(track ?jacket|windbreaker|tracksuit|track top)\b/i, "jacket-track"],
  [["coat"], /\bduster\b/i, "coat-duster"],
  [["coat"], /\b(lab ?coat|labcoat|medical coat|white coat|doctor'?s? coat)\b/i, "coat-lab"],
  // tops
  [["hoodie"], /\b(zip|zip-?up|zipper)\b/i, "hoodie-zip"],
  [[...TOPS, "pants"], /\b(pajamas?|pyjamas?|pjs|sleep ?shirt|loungewear)\b/i, "top-pajamas"],
  [TOPS, /\b(one[- ]sleeve(d)?|single[- ]sleeve|one[- ]shoulder|asymmetric(al)?|chrome[- ]cut|arm[- ]out)\b/i, "top-onesleeve"],
  [[...TOPS, "dress"], /\b(backless|open[- ]back|low[- ]back|spine[- ]cut)\b/i, "top-backless"],
  [TOPS, /\b(hawaiian|aloha|camp collar|bowling shirt)\b/i, "top-hawaiian"],
  [TOPS, /\b(jersey|football shirt|team shirt)\b/i, "top-jersey"],
  [TOPS, /\bhalter\b/i, "top-halter"],
  [TOPS, /\b(tube top|boob tube)\b/i, "top-tube"],
  [[...TOPS, "hoodie", "overshirt"], /\bcardigan\b/i, "top-cardigan"],
  [[...TOPS, "vest", "bra"], /\b(corset|bustier)\b/i, "top-corset"],
  [TOPS, /\b(turtle-?neck|mock-?neck|roll-?neck|polo-?neck)\b/i, "top-turtleneck"],
  [[...TOPS, "hoodie"], /\b(sweater|jumper|knit|cardigan|pullover)\b/i, "top-sweater"],
  [TOPS, /\bcrop(ped)?\b/i, "top-crop"],
  [TOPS, /\b(blouse|chiffon|silk top|peasant top)\b/i, "top-blouse"],
  // bottoms
  [["pants"], /\b(techwear|tech-wear|strapped)\b/i, "pants-techwear"],
  [["pants"], /\bcargo/i, "pants-cargo"],
  [["pants"], /\b(baggy|wide-?leg|parachute|flared?|bell-?bottoms?|palazzo)\b/i, "pants-baggy"],
  [["shorts"], /\b(bike shorts|cycling shorts|spandex shorts|hot ?pants)\b/i, "shorts-bike"],
  [["shorts"], /\bcargo\b/i, "shorts-cargo"],
  [["bodysuit"], /\b(overalls|dungarees)\b/i, "bodysuit-overalls"],
  // Netrunner cuts (2026-11-12: "a variation like a leotard"): the leotard cut, shorts, sleeveless, then the full suit.
  [["bodysuit"], /\b(netrunn(er|ing)|jack-?in|runner|deck)\b.*\b(leotard|high-?cut|bodysuit cut)\b|\bleotard\b.*\b(netrunn(er|ing)|jack-?in|runner)\b/i, "bodysuit-netrunner-leotard"],
  [["bodysuit"], /\b(netrunn(er|ing)|jack-?in|runner)\b.*\b(shorts?|short-?cut|half)\b/i, "bodysuit-netrunner-short"],
  [["bodysuit"], /\b(netrunn(er|ing)|jack-?in|runner)\b.*\b(sleeveless|vest)\b|\bsleeveless\b.*\b(netrunn(er|ing)|runner)\b/i, "bodysuit-netrunner-sleeveless"],
  [["bodysuit"], /\b(netrunn(er|ing)|jack-?in suit|runner suit|deck suit)\b/i, "bodysuit-netrunner"],
  [["bodysuit"], /\bleotard\b/i, "bodysuit-leotard"],
  [["bodysuit"], /\bsinglets?\b/i, "bodysuit-singlet"],
  [["bodysuit"], /\b(hazmat|nbc suit|biohazard|cleanroom)\b/i, "bodysuit-hazmat"],
  [["bodysuit"], /\b(wetsuit|dive ?suit|diving suit)\b/i, "bodysuit-wetsuit"],
  [["bodysuit"], /\b(flight ?suit|pilot'?s? suit|aerodyne suit|av suit)\b/i, "bodysuit-flight"],
  [["bodysuit"], /\b(swimsuit|one-piece|bathing suit|swimwear)\b/i, "bodysuit-swimsuit"],
  [["bodysuit"], /\b(onesie|kigurumi|footie)\b/i, "bodysuit-onesie"],
  [["bodysuit"], /\b(catsuit|latex suit|second skin|unitard)\b/i, "bodysuit-catsuit"],
  [["bodysuit"], /\b(jumpsuit|coveralls?|boiler ?suit)\b/i, "bodysuit-jumpsuit"],
  [["skirt"], /\b(maxi|long skirt|floor-?length)\b/i, "skirt-maxi"],
  [["skirt"], /\b(tutu|tulle|petticoat|crinoline)\b/i, "skirt-tutu"],
  [["pants"], /\b(joggers?|sweat ?pants|track ?pants|sweats)\b/i, "pants-joggers"],
  [["pants"], /\b(slacks|trousers|suit pants|dress pants|chinos|pleated pants)\b/i, "pants-slacks"],
  [["skirt"], /\b(pencil|wiggle)\b/i, "skirt-pencil"],
  [["skirt"], /\b(mini|micro)\b/i, "skirt-mini"],
  // footwear
  [["shoes", "boots"], /\b(skates?|rollerblades?|inline skates?|roller ?skates?)\b/i, "shoes-skates"],
  [["boots"], /\b(cowboy|western|roper)\b/i, "boots-cowboy"],
  [["boots"], /\b(heeled|heels?|platform|stiletto|thigh-?high|knee-?high|over-?the-?knee|go-?go)\b/i, "boots-heeled"],
  [["shoes"], /\bplatform (sneakers?|trainers?|shoes?|kicks)\b/i, "shoes-platform"],
  [["shoes"], /\b(slippers?|house shoes|mules?)\b/i, "shoes-slippers"],
  [["shoes"], /\b(heels?|pumps?|stilettos?|platforms?|wedges?)\b/i, "shoes-heels"],
  [["shoes"], /\b(sandals?|flip-?flops?|slides?|geta|zori)\b/i, "shoes-sandals"],
  [["shoes"], /\b(loafers?|oxfords?|dress shoes|brogues?|derby|wingtips?|flats|mary janes?|monk straps?)\b/i, "shoes-dress"],
  // hats, eyes, face
  [["hat", ...JEWELLERY], /\b(neural (band|headband|crown)|netrunner headband|interface (band|headband)|jack ?band|link band)\b/i, "hat-neuralband"],
  [["hat"], /\b(hard ?hat|safety helmet|construction helmet)\b/i, "hat-hardhat"],
  [["hat"], /\bhelmet\b/i, "hat-helmet"],
  [["hat", ...JEWELLERY], /\b(tiara|crown|diadem|circlet)\b/i, "hat-tiara"],
  [["hat"], /\b(top ?hat|stovepipe)\b/i, "hat-tophat"],
  [["hat"], /\b(cowboy|stetson|ten-?gallon)\b/i, "hat-cowboy"],
  [["hat"], /\bberet\b/i, "hat-beret"],
  [["hat"], /\b(turban|dastar|pagri)\b/i, "hat-turban"],
  [["hat", "scarf"], /\b(hijab|niqab|khimar|headscarf)\b/i, "hat-hijab"],
  [["hat", ...JEWELLERY], /\b(hair ?clips?|barrettes?|hair ?pins?|kanzashi|scrunchie|hair ?tie)\b/i, "hat-hairclip"],
  [["hat"], /\b(beanie|knit cap|toque|watch cap)\b/i, "hat-beanie"],
  [["hat"], /\b(bandann?a|headband|do-?rag|headscarf|head ?wrap)\b/i, "hat-bandana"],
  [["hat"], /\b(ball ?cap|baseball|snapback|trucker|cap)\b/i, "hat-cap"],
  [["glasses", "mirrorshades"], /\bgoggles\b/i, "glasses-goggles"],
  [["glasses", "mirrorshades"], /\bvisor\b/i, "glasses-visor"],
  [["mask"], /\b(oni|kabuki|hannya|demon|kitsune|noh)\b/i, "mask-oni"],
  // bags
  [["bag", "backpack"], /\b(deck (case|sling|bag|carrier)|cyberdeck)\b/i, "bag-deck"],
  [["bag"], /\b(messenger|courier bag|satchel)\b/i, "bag-messenger"],
  [["bag"], /\b(duffel|duffle|gym bag|kit bag|holdall)\b/i, "bag-duffel"],
  [["bag"], /\b(briefcase|attach[eé]|portfolio|laptop bag)\b/i, "bag-briefcase"],
  [["bag"], /\b(belt ?bag|fanny|bum ?bag|waist ?bag|hip ?bag|sling bag)\b/i, "bag-beltbag"],
  [["bag"], /\b(clutch|purse|evening bag|handbag|wallet)\b/i, "bag-clutch"],
  [["bag"], /\b(tote|shopper|carryall)\b/i, "bag-tote"],
  // wrists, hands, neck
  [["watch", "wristband"], /\b(smart ?watch|smartwatch|fitness|agent band|wrist ?(comp|computer|agent))\b/i, "watch-smart"],
  [["wristband"], /\b(bracelet|bangle|charm bracelet|anklet)\b/i, "wristband-bracelet"],
  [["wristband"], /\bcuffs?\b/i, "wristband-cuff"],
  [["gloves"], /\b(fingerless|half-?finger|cut-?off)\b/i, "gloves-fingerless"],
  [["gloves"], /\b(gauntlets?|cyber[- ]?gloves?|armou?red gloves?|power gloves?)\b/i, "gloves-gauntlet"],
  [["gloves"], /\b(opera|elbow|evening gloves|long gloves)\b/i, "gloves-long"],
  [["choker", "necklace"], /\b(neck ?guard|port collar|data collar|neural collar|gorget|high collar)\b/i, "choker-neckguard"],
  [["tie"], /\bbow ?tie\b/i, "tie-bowtie"],
  [["scarf"], /\b(shemagh|keffiyeh|kufiya)\b/i, "scarf-shemagh"],
  [["scarf"], /\b(stole|boa|fur collar|tippet)\b/i, "scarf-stole"],
  [["scarf"], /\b(shawl|pashmina|wrap)\b/i, "scarf-shawl"],
  [["cloak"], /\b(poncho|serape)\b/i, "cloak-poncho"],
  // jewellery and the odd accessory (worn as CPR jewellery)
  [JEWELLERY, /\b(dog ?tags?)\b/i, "dogtags"],
  [[...JEWELLERY, "hat", "glasses"], /\b(headphones?|earbuds?|headset|cans)\b/i, "headphones"],
  [JEWELLERY, /\b(earrings?|studs|hoops|ear ?cuffs?|piercings?)\b/i, "earrings"],
]);

/** The icon for a piece: its slot's own, a tee for a shirt the name calls a tee, then any variant the name picks. */
export const garmentKind = (scSlot, name = "") => {
  const base = (scSlot === "shirt" || scSlot === "undershirt") && TEE_WORDS.test(name) ? "tee" : GARMENT_ICON[scSlot] ?? null;
  if (!base || !name) return base;
  const hit = GARMENT_VARIANTS.find(([kinds, re]) => (kinds.includes(base) || kinds.includes(scSlot)) && re.test(name));
  return hit ? hit[2] : base;
};

// ── colour helpers ──────────────────────────────────────────────────────────

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? "").trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = (rgb) => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;

/** Lighten (+) or darken (−) a colour by a fraction. */
export function shade(hex, amount) {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return toHex(rgb.map((v) => (amount >= 0 ? v + (255 - v) * amount : v * (1 + amount))));
}

/** A stable small number in [-1, 1] from an id (the per-item shade shift). */
export function jitter(id = "") {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  return ((h % 2001) / 1000) - 1;
}

/**
 * The colours a garment shows.
 * @param {object} p
 * @param {string} [p.id]        item id (for the shade shift)
 * @param {string} [p.name]
 * @param {string} [p.cprStyle]  CPR system.style
 * @param {object} [p.authored]  styleData.colors { primary, accent }
 * @param {string[]} [p.palette] the faction palette the item reads as, if any
 * @param {number} [p.jitterAmount] how far the shade shift goes (default 0.08)
 * @param {string} [p.description] the item's description (colour words after the name's)
 * @returns {{primary: string, accent: string, source: "authored"|"name"|"description"|"faction"|"style"|"default"}}
 */
/** The colour words in a piece of text, in the order they appear (each colour once). */
export function colorsInText(text = "") {
  const t = String(text).replace(/<[^>]+>/g, " ").slice(0, 240);
  const hits = [];
  for (const [re, hex] of NAME_COLORS) {
    const m = new RegExp(re.source, "gi").exec(t);
    if (m) hits.push({ at: m.index, hex });
  }
  return [...new Set(hits.sort((a, b) => a.at - b.at).map((h) => h.hex))];
}

export function garmentColors({ id = "", name = "", description = "", cprStyle = null, authored = {}, palette = null, jitterAmount = 0.08 } = {}) {
  if (authored?.primary || authored?.accent) {
    const base = STYLE_COLORS[cprStyle] ?? DEFAULT_COLORS;
    return { primary: authored.primary ?? base[0], accent: authored.accent ?? base[1], source: "authored" };
  }
  const j = jitter(id) * jitterAmount;
  const style = STYLE_COLORS[cprStyle] ?? null;
  for (const [re, hex] of NAME_COLORS) {
    if (re.test(name)) {
      // The description can still name the trim ("black boots with red soles").
      const other = colorsInText(description).find((h) => h !== hex);
      return { primary: shade(hex, j), accent: other ?? style?.[1] ?? shade(hex, 0.35), source: "name" };
    }
  }
  // The description, when the name says nothing (2026-11-12): the first colour is the main, the next the trim.
  const said = colorsInText(description);
  if (said.length) return { primary: shade(said[0], j), accent: said[1] ?? style?.[1] ?? shade(said[0], 0.35), source: "description" };
  if (Array.isArray(palette) && palette.length) {
    return { primary: shade(palette[0], j), accent: palette[1] ?? shade(palette[0], 0.35), source: "faction" };
  }
  if (style) return { primary: shade(style[0], j), accent: style[1], source: "style" };
  return { primary: shade(DEFAULT_COLORS[0], j), accent: DEFAULT_COLORS[1], source: "default" };
}
