/**
 * engine/auto-tone.mjs — a piece's vibe and dress register when the GM hasn't set them (2026-11-12).
 *
 * Most clothing in a world has no authored vibe or register, so the tone radar sat empty and every outfit read
 * Street. Now each worn piece gets a guess from what it plainly is:
 *
 *   vibe     — its CPR style (Gang Colors → menacing, High Fashion → elegant…), its material and pattern (latex →
 *              sexy, sequins → flashy, distressed → scrappy…), what kind of garment it is (lingerie → sexy,
 *              pauldron → menacing), words in its name ("tactical", "spiked", "kawaii"…) and its condition
 *              (bloodied → menacing). Small points, capped per piece, so a look leans rather than shouts.
 *   register — words in its name first (gown → Ceremonial, suit → Formal, sweats → Casual, negligee → Intimate),
 *              then the garment (bra and underwear → Intimate, robe → Casual), then the CPR style (High Fashion and
 *              Business Wear → Formal, Leisurewear → Casual). Pieces with nothing to say (shoes, a plain tee, a
 *              necklace) have no opinion: they follow the rest of the outfit.
 *
 * Authored values always win: a piece with its own vibe gets no guessed vibe; one with its own register keeps it.
 * Pure. Tables and points live in tunables.tone, so the GM Config can change them.
 */

import { nameSlot } from "./slot-defaults.mjs";
import { textureFor } from "./garment-texture.mjs";

// "suit" that means a suit, not a jumpsuit, wetsuit, netrunner suit…
const SUIT = /(?<!\b(jump|body|track|wet|swim|cat|boiler|flight|hazmat|sweat|space|power|g|exo|combat|tactical|netrunn(er|ing)|jack-?in|env|bunny|birthday|play|sauna|dry|sun|ski|snow|rain|bio|mech|armou?r(ed)?)[\s-]?)\bsuits?\b/i;

/** Name words → register (first match wins). */
export const REGISTER_NAME_RULES = Object.freeze([
  [/\b(ball ?gown|evening gown|gowns?|tuxedos?|tux|tailcoat|white tie|morning coat|furisode|uchikake|formal kimono|wedding|bridal|ceremonial|regalia|vestments)\b/i, 4],
  [/\b(lingerie|negligee|nightgown|nightie|babydoll|chemise|sleepwear|bathrobe|dressing ?gown|house ?robe|boudoir)\b/i, 0],
  [/\b(pajamas?|pyjamas?|sweats|sweatpants|sweatshirt|joggers|track ?suit|tracksuit|track pants|flip-?flops|slides|sandals|slippers|swimsuit|swimwear|swim|bikini|board ?shorts|gym|yoga|workout|lounge(wear)?|sundress|onesie|kigurumi)\b/i, 1],
  [SUIT, 3],
  [/\b(blazers?|sport ?coat|dress shirt|dress shoes|oxfords?|brogues|loafers|waistcoat|neck ?tie|bow ?tie|cravat|cufflinks|pencil skirt|cocktail|slacks|stilettos?|pumps|kimono|qipao|cheongsam|hanbok|ao ?dai|saree|sari|pinstripe|opera gloves|hakama|montsuki)\b/i, 3],
]);

/** Garment kind → register when the name says nothing. */
export const REGISTER_SLOT = Object.freeze({ bra: 0, underwear: 0, robe: 1 });

/** Name words → tone points (every match adds). */
export const VIBE_NAME_RULES = Object.freeze([
  [/\b(gowns?|evening|couture|silk|satin|velvet|pearls?|diamonds?|opera)\b/i, "elegant"],
  [/\b(lingerie|corset|bustier|garters?|fishnets?|stockings|negligee|thong|g-?string|plunge|backless|sheer|leotard|catsuit)\b/i, "sexy"],
  [/\b(spiked?|spikes|skulls?|bones?|teeth|razor|barbed|blades?|reaper|death)\b/i, "menacing"],
  [/\b(punk|anarch\w*|studs|studded|safety ?pins?|slogans?|mohawk|band tee|anti-?corp\w*|protest|riot|graffiti|patches|tartan|bondage|rocker(boy)?|rebel\w*|defiant|chains?)\b/i, "rebel"],
  [SUIT, "sharp"],
  [/\b(blazers?|tailored|pinstripe|power|executive|corporate|office|briefcase|necktie|oxfords?)\b/i, "sharp"],
  [/\b(tactical|combat|cargo|utility|work|field|ripstop|hiking|survival|mil-?spec|kevlar)\b/i, "rugged"],
  [/\b(neon|glitter|holo(graphic)?|led|sparkl\w*|sequin\w*|metallic|gold(en)?|chrome|rhinestones?|glam)\b/i, "flashy"],
  [/\b(cute|kawaii|bunny|kitty|cat ?ears?|pastel|frill\w*|ruffle\w*|bows?|hearts?|plush|candy|lolita)\b/i, "cute"],
  [/\b(torn|ripped|patched|threadbare|salvaged|scrap|tattered|frayed|second-?hand|thrift)\b/i, "scrappy"],
  [/\b(pimp|sleaze|sleazy|greasy|vinyl|leopard|zebra|velour|gold chain|mesh tank|loud)\b/i, "sleazy"],
  [/\b(ghost|void|wraith|phantom|ritual|occult|bone-?white|neural|jack-?in|netrunn(er|ing)|cyberdeck|spectral|faceless)\b/i, "eerie"],
  [/\b(mirrorshades|aviators?|bomber|biker|moto|racer|shades|leather jacket)\b/i, "cool"],
]);

const add = (map, tag, pts, why, whyList) => {
  if (!tag || !pts) return;
  map[tag] = (map[tag] ?? 0) + pts;
  whyList.push({ tag, pts, why });
};

/**
 * One piece's guessed tones.
 * @param {object} p
 * @param {string} [p.name]
 * @param {string} [p.description]
 * @param {string} [p.cprStyle]     CPR system.style
 * @param {string} [p.scSlot]       authored garment, else read from the name
 * @param {string} [p.condition]    pristine | worn | damaged | bloodied
 * @param {object} [p.authored]     the piece's styleData (pattern, material, vibe)
 * @param {object} [T]              tunables.tone
 * @returns {{ vibe: Record<string, number>, why: {tag, pts, why}[] }}  empty when the piece authors its own vibe
 */
export function guessVibe({ name = "", description = "", cprStyle = null, scSlot = null, condition = null, authored = {} } = {}, T = {}) {
  const vibe = {};
  const why = [];
  if (authored?.vibe && Object.values(authored.vibe).some((v) => v)) return { vibe, why, authored: true };
  const P = T.points ?? {};
  for (const [tag, pts] of Object.entries((T.styleVibe ?? {})[cprStyle] ?? {})) add(vibe, tag, pts, `its style`, why);
  const { pattern, material } = textureFor({ name, description, authored: authored ?? {} });
  for (const [tag, pts] of Object.entries((T.materialVibe ?? {})[material] ?? {})) add(vibe, tag, pts, `${material}`, why);
  for (const [tag, pts] of Object.entries((T.patternVibe ?? {})[pattern] ?? {})) add(vibe, tag, pts, `${pattern}`, why);
  const slot = scSlot || nameSlot(name);
  for (const [tag, pts] of Object.entries((T.garmentVibe ?? {})[slot] ?? {})) add(vibe, tag, pts, `a ${slot}`, why);
  const seen = new Set();
  for (const [re, tag] of VIBE_NAME_RULES) {
    if (seen.has(tag) || !re.test(name)) continue;
    seen.add(tag);
    add(vibe, tag, P.name ?? 1, `"${(name.match(re) ?? [""])[0].toLowerCase()}"`, why);
  }
  for (const [tag, pts] of Object.entries((T.conditionVibe ?? {})[condition] ?? {})) add(vibe, tag, pts, condition, why);
  // One piece leans; it doesn't shout.
  const cap = T.itemCap ?? 2;
  for (const t of Object.keys(vibe)) vibe[t] = Math.min(cap, Math.round(vibe[t] * 100) / 100);
  return { vibe, why, authored: false };
}

/**
 * One piece's guessed register, or null when it has no opinion.
 * @returns {{ register: number, why: string } | null}
 */
export function guessRegister({ name = "", cprStyle = null, scSlot = null } = {}, T = {}) {
  for (const [re, reg] of REGISTER_NAME_RULES) {
    const m = name.match(re);
    if (m) return { register: reg, why: `"${m[0].toLowerCase()}"` };
  }
  const slot = scSlot || nameSlot(name);
  if (slot && REGISTER_SLOT[slot] != null) return { register: REGISTER_SLOT[slot], why: `a ${slot}` };
  const s = (T.styleRegister ?? {})[cprStyle];
  if (s != null) return { register: s, why: "its style" };
  return null;
}

/**
 * The outfit's guessed tones: every visible piece without its own vibe, scaled by how much it reads, plus what
 * shows of the body (chrome). Brand and authored tones come from the cascade as before; this is added on top.
 * @param {object[]} pieces  [{ id, name, description, cprStyle, scSlot, condition, authored }]
 * @param {Record<string, number>} [factors]  read weight per piece id (0 = covered)
 * @param {{ shown?: number, borg?: number }} [chrome]  chrome on show and full-borg pieces
 * @param {object} [T]  tunables.tone
 * @returns {{ vibe: Record<string, number>, sources: {tag, pts, item, why}[] }}
 */
export function outfitAutoVibe(pieces = [], factors = {}, chrome = {}, T = {}) {
  const vibe = {};
  const sources = [];
  for (const p of pieces) {
    const f = factors?.[p.id] ?? 1;
    if (f <= 0) continue;
    const g = guessVibe(p, T);
    for (const [tag, pts] of Object.entries(g.vibe)) {
      const v = pts * f;
      vibe[tag] = (vibe[tag] ?? 0) + v;
      sources.push({ tag, pts: Math.round(v * 100) / 100, item: p.name, why: g.why.filter((w) => w.tag === tag).map((w) => w.why).join(", ") });
    }
  }
  const C = T.chrome ?? {};
  const shownPts = Math.min(C.shownCap ?? 2, (chrome.shown ?? 0) * (C.shownPer ?? 0.5));
  if (shownPts > 0) { vibe.menacing = (vibe.menacing ?? 0) + shownPts; sources.push({ tag: "menacing", pts: shownPts, item: "Chrome on show", why: `${chrome.shown} piece${chrome.shown > 1 ? "s" : ""}` }); }
  const borgPts = Math.min(C.borgCap ?? 2, (chrome.borg ?? 0) * (C.borgPer ?? 1));
  if (borgPts > 0) { vibe.eerie = (vibe.eerie ?? 0) + borgPts; sources.push({ tag: "eerie", pts: borgPts, item: "Heavy chrome", why: "more machine than skin" }); }
  // The whole outfit's guesses stay under what a GM would author on purpose.
  const cap = T.outfitCap ?? 6;
  for (const t of Object.keys(vibe)) vibe[t] = Math.min(cap, Math.round(vibe[t] * 100) / 100);
  return { vibe, sources };
}

/** Add two vibe maps. */
export function mergeVibe(a = {}, b = {}) {
  const out = { ...a };
  for (const [t, v] of Object.entries(b)) out[t] = Math.round(((out[t] ?? 0) + v) * 100) / 100;
  return out;
}

/** The tones an outfit leads with: its dominant tones, else its top tone if it clears the floor. */
export function leadingTones(vibes, floor = 2) {
  if (vibes?.dominant?.length) return vibes.dominant;
  const top = (vibes?.spokes ?? []).filter((s) => s.value >= floor).sort((a, b) => b.value - a.value)[0];
  return top ? [top.tag] : [];
}

/**
 * How a place feels about a look: +1 per liked tone it leads with, −1 per disliked one.
 * @param {string[]} tones  leadingTones()
 * @param {{ likes?: string[], dislikes?: string[] }} [taste]
 * @returns {{ score: number, liked: string[], disliked: string[] }}
 */
export function toneTaste(tones = [], taste = {}) {
  const liked = tones.filter((t) => (taste?.likes ?? []).includes(t));
  const disliked = tones.filter((t) => (taste?.dislikes ?? []).includes(t));
  return { score: liked.length - disliked.length, liked, disliked };
}

/** The register a type dresses in: its own entry, else its family's, else Street. */
export function typeRegister(typeKey, parent, T = {}) {
  const R = T.typeRegister ?? {};
  return R[typeKey] ?? R[parent] ?? T.defaultRegister ?? 2;
}

/** A district's usual register and tone taste: its own fields, else its type's defaults. */
export function districtTone(district = {}, T = {}) {
  const byType = (T.districtTypes ?? {})[district.type] ?? {};
  return {
    register: district.register ?? byType.register ?? 2,
    likes: district.tone?.likes ?? byType.likes ?? [],
    dislikes: district.tone?.dislikes ?? byType.dislikes ?? [],
  };
}

/** A faction's tones: its own, else its type family's. */
export function factionTones(faction = {}, archetypeDefs = {}, T = {}) {
  if (Array.isArray(faction.tone)) return faction.tone;
  const fam = (T.familyTones ?? {});
  return fam[faction.archetype] ?? fam[archetypeDefs[faction.archetype]?.parent] ?? [];
}
