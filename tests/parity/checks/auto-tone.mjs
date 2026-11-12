/**
 * checks/auto-tone.mjs — 2026-11-12: guessed vibe and register, and who reacts to them (doors, districts, the type
 * read, factions, disguise). Fixture-independent.
 */

import { TUNABLES_DEFAULTS as TD } from "../../../scripts/config/tunables.mjs";
import { guessVibe, guessRegister, outfitAutoVibe, toneTaste, typeRegister, districtTone, factionTones, leadingTones } from "../../../scripts/engine/auto-tone.mjs";
import { dressRegister } from "../../../scripts/engine/formality.mjs";
import { evaluateGate } from "../../../scripts/engine/scene-gate.mjs";
import { registerForFaction } from "../../../scripts/engine/disguise.mjs";
import { fitVerdict } from "../../../scripts/engine/red-reads.mjs";
import { vibeProfile } from "../../../scripts/engine/vibes.mjs";
import { VIBE_TAGS } from "../../../scripts/constants.mjs";
import { SCENE_GATES } from "../../../scripts/config/scene-gates.mjs";

const MODULE_ID = "night-city-style-over-all";
const T = TD.tone;
let n = 0;
const piece = (name, sd = {}, style = null) => ({
  id: `tone-${n++}`, name, type: "clothing", img: null, system: { equipped: "equipped", style }, effects: [],
  flags: { [MODULE_ID]: { styleData: sd } },
});
const reg = (name, style = null) => guessRegister({ name, cprStyle: style }, T)?.register ?? null;
const guesser = (item, sd) => {
  const g = guessRegister({ name: item.name, cprStyle: item.system.style }, T);
  return { register: g?.register ?? null, why: g?.why ?? "", slot: sd.scSlot ?? null };
};
const gateToken = (leading, register = 2) => ({
  styleScore: 100, tier: { number: 5, grade: "A" }, styles: {}, weapons: { visible: [], concealed: [] }, visibleChromeCount: 0,
  archetypes: [], socialStats: { cool: 10, personalGrooming: 10, wardrobeAndStyle: 10, reputation: 10 },
  formality: { register }, vibes: { leading },
});

export default function autoToneChecks() {
  const gowned = dressRegister({
    items: [piece("Black Silk Evening Gown", { scSlot: "dress" }), piece("Red Lace Lingerie Set", { scSlot: "underwear" }), piece("Pearl Necklace"), piece("Stiletto Heels")],
    guess: guesser, guessTunables: T,
  }, TD.formality);
  const lingerieOnly = dressRegister({ items: [piece("Red Lace Lingerie Set", { scSlot: "underwear" }), piece("Pearl Necklace")], guess: guesser, guessTunables: T }, TD.formality);
  const authoredWins = dressRegister({ items: [piece("Sweatpants", { formality: 3 })], guess: guesser, guessTunables: T }, TD.formality);
  const flipflops = dressRegister({ items: [piece("Black Silk Evening Gown", { scSlot: "dress" }), piece("Rubber Flip-Flops")], guess: guesser, guessTunables: T }, TD.formality);
  const smartCasual = dressRegister({ items: [piece("Navy Blazer", { scSlot: "jacket" }), piece("Black Jeans", { scSlot: "pants" }), piece("Grey Tee", { scSlot: "shirt" })], guess: guesser, guessTunables: T }, TD.formality);
  const loafersOnly = dressRegister({ items: [piece("Leather Loafers", { scSlot: "shoes" }), piece("Grey Tee", { scSlot: "shirt" }), piece("Black Jeans", { scSlot: "pants" })], guess: guesser, guessTunables: T }, TD.formality);
  const fullSuit = dressRegister({ items: [piece("Charcoal Suit Jacket", { scSlot: "jacket" }), piece("Charcoal Suit Trousers", { scSlot: "pants" }), piece("Dress Shirt", { scSlot: "shirt" }), piece("Leather Oxfords", { scSlot: "shoes" })], guess: guesser, guessTunables: T }, TD.formality);
  const nothingSays = dressRegister({ items: [piece("Plain Tee"), piece("Sneakers")], guess: guesser, guessTunables: T }, TD.formality);

  const outfit = outfitAutoVibe([
    { id: "a", name: "Spiked Gang Jacket", cprStyle: "gangColors", condition: "bloodied" },
    { id: "b", name: "Spiked Gang Pants", cprStyle: "gangColors" },
    { id: "c", name: "Skull Mask", cprStyle: "gangColors" },
    { id: "d", name: "Spiked Collar", cprStyle: "gangColors" },
    { id: "e", name: "Kawaii Bunny Hoodie", cprStyle: "asiaPop" },
  ], { e: 0 }, { shown: 3, borg: 1 }, T);

  const dislike = evaluateGate({ tokenData: gateToken(["scrappy"]), criteria: { dislikesVibe: ["scrappy"], likesVibe: ["sharp"] }, tunables: TD });
  const like = evaluateGate({ tokenData: gateToken(["sharp"]), criteria: { dislikesVibe: ["scrappy"], likesVibe: ["sharp"] }, tunables: TD });

  const archetypes = { corpo_suit: { parent: "corpo" } };
  const suit = { archetype: "corpo_suit" };
  const sweats = registerForFaction({ confidence: 70, label: "x" }, { register: 1, counted: 2 }, suit, archetypes, TD);
  const suited = registerForFaction({ confidence: 70, label: "x" }, { register: 3, counted: 2 }, suit, archetypes, TD);
  const bare = registerForFaction({ confidence: 70, label: "x" }, { register: 1, counted: 0 }, suit, archetypes, TD);

  const fit = fitVerdict({ district: { name: "Kabuki", level: "NEUTRAL", styleScore: 25, toneNotes: ["flashy suits it"] } }, "gm", TD);
  const gates = SCENE_GATES?.gates ?? {};
  const allTastes = Object.values(gates).every((g) => Array.isArray(g.criteria?.likesVibe) && Array.isArray(g.criteria?.dislikesVibe));
  const tonesKnown = Object.values(gates).flatMap((g) => [...(g.criteria?.likesVibe ?? []), ...(g.criteria?.dislikesVibe ?? [])]).every((t) => VIBE_TAGS.includes(t));

  return [
    {
      name: "auto-tone — register from the name, the garment, then the style; nothing to say = no opinion",
      actual: {
        gown: reg("Black Silk Evening Gown"), tux: reg("Midnight Tuxedo"), suit: reg("Pinstripe Suit"), jumpsuit: reg("Orange Jumpsuit"),
        netrunner: reg("Netrunner Suit"), wetsuit: reg("Wetsuit"), oxfords: reg("Leather Oxfords"), sweats: reg("Grey Sweatpants"),
        negligee: reg("Silk Negligee"), houseRobe: reg("Night City Bubbles House Robe"), bra: guessRegister({ name: "Lace Bra", scSlot: "bra" }, T)?.register,
        highFashion: reg("Asymmetric Jacket", "highFashion"), leisure: reg("Hoodie", "leisurewear"), tee: reg("Plain Tee", "genericChic"),
      },
      expected: { gown: 4, tux: 4, suit: 3, jumpsuit: null, netrunner: null, wetsuit: null, oxfords: 3, sweats: 1, negligee: 0, houseRobe: 0, bra: 0, highFashion: 3, leisure: 1, tee: null },
    },
    {
      name: "auto-tone — a piece's tones from style, name, material and condition; authored vibe wins; capped per piece",
      actual: {
        gang: guessVibe({ name: "Spiked Gang Jacket", cprStyle: "gangColors" }, T).vibe,
        bloodiedCapped: guessVibe({ name: "Spiked Jacket", cprStyle: "gangColors", condition: "bloodied" }, T).vibe.menacing,
        lucy: guessVibe({ name: "Netrunner Leotard" }, T).vibe,
        lace: guessVibe({ name: "Red Lace Lingerie Set" }, T).vibe,
        authored: guessVibe({ name: "Spiked Jacket", cprStyle: "gangColors", authored: { vibe: { cool: 2 } } }, T),
        plain: guessVibe({ name: "Plain Tee", cprStyle: "genericChic" }, T).vibe,
      },
      expected: {
        gang: { menacing: 2, rugged: 0.5 }, bloodiedCapped: 2, lucy: { sexy: 1, eerie: 1 }, lace: { sexy: 2, elegant: 0.5 },
        authored: { vibe: {}, why: [], authored: true }, plain: {},
      },
    },
    {
      name: "auto-tone — outfit tones: covered pieces don't read, chrome adds menace and eeriness, the outfit cap holds",
      actual: { menacing: outfit.vibe.menacing, cute: outfit.vibe.cute ?? 0, eerie: outfit.vibe.eerie, chromeLine: outfit.sources.some((s) => s.item === "Chrome on show") },
      expected: { menacing: T.outfitCap, cute: 0, eerie: 1.5, chromeLine: true },
    },
    {
      name: "auto-tone — register with guesses: main garments lead (heels follow a gown, flip-flops drag it down), underthings barely count under it, alone they set it; authored wins; no opinions → Street",
      actual: { gowned: gowned.labelKey, guessed: gowned.guessedCount, flipflops: flipflops.labelKey, smartCasual: smartCasual.labelKey, loafersOnly: loafersOnly.labelKey, fullSuit: fullSuit.labelKey, lingerieOnly: lingerieOnly.labelKey, authoredWins: authoredWins.labelKey, nothingSays: nothingSays.labelKey, nothingCounted: nothingSays.counted },
      expected: { gowned: "Ceremonial", guessed: 2, flipflops: "Formal", smartCasual: "Street", loafersOnly: "Street", fullSuit: "Formal", lingerieOnly: "Intimate", authoredWins: "Formal", nothingSays: "Street", nothingCounted: 0 },
    },
    {
      name: "auto-tone — three new tones on the radar (rebel: punk words); cool only from obviously cool pieces; leading tones fall back to the top tone",
      actual: {
        tags: ["sharp", "eerie", "rebel"].every((t) => VIBE_TAGS.includes(t)),
        punk: guessVibe({ name: "Studded Punk Jacket", cprStyle: "urbanFlash" }, T).vibe,
        coolOnlyWhenPlain: [guessVibe({ name: "Leather Pants", cprStyle: "urbanFlash" }, T).vibe.cool ?? 0, guessVibe({ name: "Mirrorshades" }, T).vibe.cool ?? 0],
        dominant: leadingTones(vibeProfile({ vibe: { sharp: 4, cool: 1 } }, TD.vibe)),
        fallback: leadingTones(vibeProfile({ vibe: { eerie: 2 } }, TD.vibe)),
        faint: leadingTones(vibeProfile({ vibe: { eerie: 1 } }, TD.vibe)),
      },
      expected: { tags: true, punk: { flashy: 1, rebel: 1 }, coolOnlyWhenPlain: [0, 1], dominant: ["sharp"], fallback: ["eerie"], faint: [] },
    },
    {
      name: "auto-tone — doors: a disliked tone is noticed (yellow, still in); a liked one is a pass",
      actual: {
        dislikeStatus: dislike.status, dislikeMsg: dislike.checks.some((c) => c.type === "vibe" && c.severity === "yellow"),
        likeStatus: like.status, likeMsg: like.checks.some((c) => c.type === "vibe" && c.severity === "green" && /likes/.test(c.msg)),
        everySeedGateHasTaste: allTastes, tonesKnown,
      },
      expected: { dislikeStatus: "yellow", dislikeMsg: true, likeStatus: "green", likeMsg: true, everySeedGateHasTaste: true, tonesKnown: true },
    },
    {
      name: "auto-tone — taste, district defaults, type registers, faction tones",
      actual: {
        taste: toneTaste(["flashy", "scrappy"], { likes: ["flashy"], dislikes: ["scrappy", "sleazy"] }),
        corpoDistrict: districtTone({ type: "corpo" }, T).register, ownRegister: districtTone({ type: "corpo", register: 1 }, T).register,
        ownTaste: districtTone({ type: "corpo", tone: { likes: ["sleazy"] } }, T).likes,
        suit: typeRegister("corpo_suit", "corpo", T), socialite: typeRegister("exec_socialite", "exec", T), ganger: typeRegister("gang_booster", "gang", T),
        gangTone: factionTones({ archetype: "gang_booster" }, { gang_booster: { parent: "gang" } }, T), ownTone: factionTones({ tone: ["cute"] }, {}, T),
      },
      expected: {
        taste: { score: 0, liked: ["flashy"], disliked: ["scrappy"] }, corpoDistrict: 3, ownRegister: 1, ownTaste: ["sleazy"],
        suit: 3, socialite: 4, ganger: 2, gangTone: ["menacing"], ownTone: ["cute"],
      },
    },
    {
      name: "auto-tone — disguise: passing as a corp suit in Casual costs confidence; Formal doesn't; nothing worn, no change",
      actual: { sweats: [sweats.applied, sweats.confidence], suited: [suited.applied, suited.confidence], bare: [bare.applied, bare.confidence] },
      expected: { sweats: [true, 70 - 2 * TD.formality.disguise.penaltyPerStep], suited: [false, 70], bare: [false, 70] },
    },
    {
      name: "auto-tone — district fit says why the tone helped",
      actual: { verdict: fit.verdict, why: fit.votes[0].why },
      expected: { verdict: "fits", why: "your style suits the street (flashy suits it)" },
    },
  ];
}
