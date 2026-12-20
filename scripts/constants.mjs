/**
 * constants.mjs — single source of truth for IDs, flag keys, settings keys, enums.
 *
 * Never hardcode any of these strings elsewhere in the codebase. The module id is
 * LOCKED (it is the flag scope, settings namespace, and socket channel) — see CLAUDE.md.
 *
 * Spec: SC-Module-Architecture-Guide.md §5.1
 */

export const MODULE_ID = "night-city-style-over-all";

// Flag keys — never hardcode these strings anywhere else.
export const FLAGS = {
  STYLE_DATA:  "styleData",   // item: the SC metadata blob (§5.2)
  OUTFITS:     "outfits",     // actor: saved outfit presets (§7.4)
  ACTOR_PREFS: "prefs",       // actor: per-character SC settings
  SCENE_STYLE: "sceneStyle",  // scene: { district, gate } tags (§14.8, M7)
  OVERRIDES:   "overrides",   // actor: GM read pins (§14.3, M9.3c) —
                              // { archetype, heat: {mode,value}, disguise, brandTier }
};

// Settings keys.
export const SETTINGS = {
  SCHEMA_VERSION:       "schemaVersion",
  CONFIG_DISTRICTS:     "districts",
  CONFIG_FACTIONS:      "factions",
  CONFIG_ARCHETYPES:    "archetypes",
  CONFIG_RATINGS:       "ratings",
  CONFIG_CYBERWARE:     "cyberware",
  CONFIG_COMMENTS:      "comments",
  CONFIG_CREWS:         "crews",
  CONFIG_SCENE_GATES:   "sceneGates",
  CONFIG_STYLE_TEMPLATES: "styleTemplates", // GM quick-dress templates (§14.5, M6)
  CONFIG_UNIFORMS:      "uniforms",     // crew/faction uniforms (§21.2, M6)
  CONFIG_SHOPS:         "shops",        // vendor entities (§21.1, M6)
  CONFIG_TRENDS:        "trends",       // rotating fashion meta (§14.4, M7)
  CONFIG_GARDEN:        "garden",       // Garden ads + event templates (§21.4, M7)
  CONFIG_BRANDS:        "brands",       // brand registry (§13.1, M9.1)
  CUSTOM_CONTENT:       "customContent", // schema 3: the GM's homebrew + edits over the built-in factions,
                                         // districts, venues and brands (services/registry-overlay.mjs)
  GARDEN_FEED:          "gardenFeed",   // hidden: rolling event-post store (§21.4)
  TUNABLES:             "tunables",   // GM overrides shadowing tunables defaults (§18)
  ICON_RECOLOR_ENABLED: "iconRecolorEnabled",
  LIVE_REFRESH:         "liveRefresh",
  CONDITION_DYNAMICS:   "conditionDynamics", // combat dirties gear (M7.8)
  STANDS_OUT_MODE:      "standsOutMode",
  READ_MODEL:           "readModel",         // A3: "affiliation" (type + whose) | "classic" (one read)     // R1: how "stands out" applies (gm | penalty | dvStep)
  TAILOR_APPROVAL:      "tailorApproval",    // design pass 2: players' Tailor work goes to the GM as a request
  PLAYERS_EDIT_STYLE:   "playersEditStyle",  // design pass 2: players see a read-only Style tab unless this is on
  ITEM_TAB_LOOK:        "itemTabLook",       // design pass 3: the whole module's look — CPR's light/dark theme (cpr) or Night City (key kept from pass 2)
  CLASSIC_STYLE_CHECKER: "classicStyleChecker", // R3: the old 6-tab Style Checker (Garden, Crew) — parked, off
  TENSION_ENABLED:      "tensionEnabled",    // R3: faction tension on the GM Dashboard — on
  GARMENT_ICON_STYLE:   "garmentIconStyle",
  GARMENT_ICONS_ON_ITEMS: "garmentIconsOnItems",
  GARMENT_BADGES: "garmentBadges",       // 2026-11-12: which corner badges show (condition, tailored, brand, faction, armour) // 2026-11-12: the icon becomes the item's own image (GM's client saves it)  // 2026-11-12: "detailed" (default) or "flat" garment icons
  GARMENT_ICONS:        "garmentIcons",
  CARE_IN_DOWNTIME:     "careInDowntime",    // 2026-11-25: washing, the tailor and Over / Under only while the care window is open (downtime)
  CARE_WINDOW:          "careWindow",        // 2026-11-25: the care window (a skin or the GM opens it when downtime starts)      // R3 / plan §13: coloured garment icons for generic CPR clothing — on
};

// Bump on every migration (see §5.4). Schema 3 is the current target.
export const CURRENT_SCHEMA = 3;

// Canonical CPR `system.style` values (cyberpunk-red-core clothing styles).
// Pulled from the reference engine; the adapter is the only place that should
// touch the raw CPR path — these keys are the normalized vocabulary.
export const STYLE_KEYS = [
  "genericChic",
  "asiaPop",
  "urbanFlash",
  "leisurewear",
  "businesswear",
  "highFashion",
  "bohemian",
  "bagLadyChic",
  "gangColors",
  "nomadLeathers",
];

// ── Frozen authoring vocabulary (guide §5.2, §27, §28) ──────────────────────
// The Item Style Tab (M4) authors against THIS field set. §26.4: freeze the
// schema before bulk-tagging the catalog so data is entered once. Open-vocab
// lists ship as the suggested set — GMs may add their own keys.

/** Chrome read-categories an item can inject (config cats + the two derived
 *  archetype profiles `display_chrome`/`combat_chrome`; matches archetypes.mjs). */
export const CHROME_READ_KEYS = [
  "visible_chrome",
  "hidden_chrome",
  "fashionware",
  "bioware",
  "borgware",
  "display_chrome",
  "combat_chrome",
];

/** Expressive vibe tags — social TONE, orthogonal to style/archetype (§22.3).
 *  The guide v1.6 nine spokes (confirmed by Christian, M9.1): independent radar
 *  axes, each a tradeoff, covering tone-space by BLENDING (mysterious ≈ high
 *  cool; regal ≈ elegant+cool; wholesome ≈ cute, low sleazy). GM-extensible;
 *  disable-able world-wide. */
export const VIBE_TAGS = [
  "cool", "cute", "sexy", "sleazy", "menacing",
  "flashy", "elegant", "rugged", "scrappy",
  // 2026-11-12: "sharp" (professional, corporate), "eerie" (netrunners, heavy chrome, the uncanny) and "rebel"
  // (punk, Rockerboys, anti-corp: studs, slogans, torn sleeves; defiant rather than dangerous or poor).
  "sharp", "eerie", "rebel",
];

/** Body regions for the slot model (§27.1). */
export const REGIONS = [
  "head", "eyes", "face", "neck", "torso", "arms",
  "hands", "waist", "legs", "feet", "back", "accessory",
];

/** Suggested `scSlot` vocabulary (§27.6) — open list; GMs add their own.
 *  Specific styles (beret, fedora) are item NAMES with scSlot: hat, not slots. */
export const SC_SLOTS = [
  "hat", "hood", "veil", "glasses", "mirrorshades", "contacts", "eyepatch", "mask", "respirator", "piercing",
  "makeup", "necklace", "choker", "scarf", "tie", "undershirt", "shirt", "overshirt",
  "vest", "jacket", "coat", "cloak", "cape", "harness", "suspenders", "apron", "bra", "underwear", "armwarmers", "pauldron", "gloves", "wristband", "watch",
  "ring", "nails", "belt", "sash", "chain", "holster", "pants", "skirt", "kilt",
  "shorts", "leggings", "legwarmers", "hakama", "bodysuit", "dress", "robe", "sari", "socks", "shoes", "boots", "bag", "backpack",
  "pin", "badge", "patch", "charm", "implantCover",
];

/** How much a garment hides (modulated by wearMode); §27.6. */
export const COVERAGE = ["none", "partial", "major", "full"];

/**
 * Design pass 2: the verdict stamp vocabulary — one word per answer, the same on every screen.
 * kind = the stamp's colour class (ok · hot · amber · cy · even).
 */
export const VERDICTS = Object.freeze({
  fits: { word: "FITS", kind: "ok" },
  even: { word: "EVEN", kind: "even" },
  out: { word: "STANDS OUT", kind: "hot" },
  holds: { word: "HOLDS", kind: "ok" },
  seenThrough: { word: "SEEN THROUGH", kind: "hot" },
  letIn: { word: "GETS IN", kind: "ok" },
  flagged: { word: "IN, BUT NOTICED", kind: "amber" },
  turnedAway: { word: "TURNED AWAY", kind: "hot" },
  shows: { word: "SHOWS", kind: "ok" },
  partly: { word: "PARTLY", kind: "amber" },
  covered: { word: "COVERED", kind: "even" },
});

/** Player-facing names of CPR's clothing slots (system.type), for summaries and lists. */
export const SLOT_LABELS = Object.freeze({
  top: "Top", bottoms: "Bottoms", jacket: "Jacket", footwear: "Footwear", hats: "Hat",
  glasses: "Glasses", mirrorshades: "Mirrorshades", contactLenses: "Contacts", jewelry: "Jewelry",
});

/** Garment wear state — partly a live toggle (§27.6). Open vocab. */
export const WEAR_MODES = ["open", "closed", "raised", "lowered", "on", "off", "slung", "tucked"];

/**
 * §27.6 live-toggle pairs — "pull your hood up mid-scene and your read shifts".
 * SYMMETRIC by design (toggling twice returns to the prior state); modes
 * outside these pairs (worn/loose/none/custom) get no toggle — author one of
 * the pair modes on the item to make it flippable.
 */
export const WEAR_MODE_TOGGLE = {
  open: "closed", closed: "open",
  raised: "lowered", lowered: "raised",
  on: "off", off: "on",
  slung: "tucked", tucked: "slung",
};

/** Optional laterality (§27.4). */
export const SIDES = ["left", "right", "pair"];

/** Condition / wear — style penalty until cleaned/repaired (§5.2). */
export const CONDITIONS = ["pristine", "worn", "damaged", "bloodied"];
/** Patterns and materials a piece can show on its icon (engine/garment-texture.mjs draws them; 2026-11-12). */
export const GARMENT_PATTERNS = ["tiedye", "holo", "chameleon", "opticamo", "glitch", "camo", "animal", "hazard", "plaid", "stripes", "floral", "polka", "graphic", "circuit", "distressed"];
/** Chest prints a piece can show on its icon (engine/garment-prints.mjs draws them; 2026-12-13). Never rename a key. */
export const GARMENT_PRINTS = ["skull", "crossbones", "heart", "brokenHeart", "bolt", "star", "starburst", "flame", "eye", "smiley", "deadSmiley", "crosshair", "anarchy", "peace", "fist", "wings", "dagger", "crown", "logoBox", "barcode", "glyph", "soundwave", "flatline", "cassette", "vinyl", "guitar", "mic", "speaker", "cat", "paw", "snake", "alien", "ghost", "fangs", "dragon", "rose", "lotus", "moon", "sun", "wave", "mushroomCloud", "skyline", "roadSign", "tv", "lantern", "hazardSign", "radiation", "arrow"];
export const GARMENT_MATERIALS = ["smart", "latex", "chrome", "sequins", "reflective", "carbon", "mesh", "lace", "fur", "leather", "denim", "ripstop", "knit", "tweed", "silk"];
/** Corner badges the GM can turn on or off (setting garmentBadges). */
export const GARMENT_BADGES = ["condition", "tailored", "brand", "faction", "armor"];

/** Garment fit (§15) — read quality + conceal potential. */
export const FITS = ["skinTight", "slim", "tailored", "offTheRack", "loose", "oversized"]; // tight → baggy (design pass 2); a label only for now
export const FIT_LABELS = { skinTight: "Skin-tight", slim: "Slim", tailored: "Tailored", offTheRack: "Off the rack", loose: "Loose", oversized: "Oversized" };

/** Garment modifications (§15.1) — the tailor's "modify clothing" layer.
 *  Mechanical wiring lives in tunables.tailor.modifications. */
export const GARMENT_MODIFICATIONS = [
  "armoredLining", "hiddenPockets", "techIntegration", "reinforced", "distressed",
];

/** Authenticity (§13.4 / §15) — counterfeit play. */
export const AUTHENTICITY = ["genuine", "counterfeit"];

/** Brand tiers (§13.1) — drives perceived cost + the style ceiling. Ordered. */
export const BRAND_TIERS = ["street", "massMarket", "premium", "luxury", "hauteCouture"];

/** Brand recognition (§13.3) — perception-gated brand literacy. Ordered broad→narrow. */
export const BRAND_RECOGNITION = ["iconic", "known", "niche"];

/** Read priority 0–3 — supersedes the boolean statementPiece (§27.6). Index = value. */
export const READ_PRIORITY_LABELS = ["Background", "Normal", "Noticeable", "Statement"];

/** Dress register 0–4 — NOT a vibe (§28). Index = value. */
export const FORMALITY_LABELS = ["Intimate", "Casual", "Street", "Formal", "Ceremonial"];
