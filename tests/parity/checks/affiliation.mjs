/**
 * checks/affiliation.mjs — "whose are you?" (archetype rework A3): colours plus one other sign, the type must fit,
 * colours alone are a hint, and doors only turn away people who actually read as a hostile faction.
 */

import { affiliationRead, readFactionKeys } from "../../../scripts/engine/affiliation.mjs";
import { evaluateGate } from "../../../scripts/engine/scene-gate.mjs";

const RED = "#c8102e";
const factions = {
  maelstrom: { label: "Maelstrom", archetype: "gang_booster", palette: [RED, "#111111"], signature: { motifs: ["skull"], pieces: [{ garment: "vest", style: "gangColors" }], chrome: ["borgware"], brands: [] } },
  tyger_claws: { label: "Tyger Claws", archetype: "gang_organized", palette: ["#f2b134"], signature: { motifs: ["tiger"], pieces: [], chrome: [] } },
  gold_dragons: { label: "Gold Dragons", archetype: "gang_organized", palette: ["#f2b134"], signature: { motifs: ["dragon"], pieces: [{ garment: "jacket", style: null }] } },
};
const archetypeDefs = { gang_booster: { parent: "gang" }, gang_organized: { parent: "gang" }, corpo_suit: { parent: "corpo" } };
const booster = [{ key: "gang_booster", confidence: 70 }, { key: "gang_organized", confidence: 40 }];
const suit = [{ key: "corpo_suit", confidence: 80 }];
const piece = (name, colors, extra = {}) => ({ id: name, name, text: "", garment: "shirt", style: "gangColors", colors, brand: null, factions: {}, ...extra });

export default function affiliationChecks() {
  const checks = [];
  const run = (p) => affiliationRead({ archetypeDefs, factions, types: booster, ...p });

  const coloursOnly = run({ pieces: [piece("red tee", [RED]), piece("red pants", [RED]), piece("red cap", [RED])] });
  checks.push({ name: "affiliation — colours alone are a hint, not a read", actual: { read: coloursOnly.read, hints: coloursOnly.hints }, expected: { read: [], hints: ["maelstrom"] } });

  const withMotif = run({ pieces: [piece("Skull tee", [RED]), piece("red pants", [RED])] });
  checks.push({ name: "affiliation — colours plus a motif reads", actual: withMotif.read, expected: ["maelstrom"] });

  const onASuit = affiliationRead({ archetypeDefs, factions, types: suit, pieces: [piece("Skull tee", [RED]), piece("red pants", [RED])] });
  checks.push({ name: "affiliation — their colours on the wrong type are off-type, not read", actual: { read: onASuit.read, off: onASuit.entries.find((e) => e.key === "maelstrom")?.offType }, expected: { read: [], off: true } });

  const stranger = run({ pieces: [piece("Skull tee", [RED]), piece("red pants", [RED])], knowing: false });
  checks.push({ name: "affiliation — motifs don't count for someone who wouldn't know them", actual: stranger.read, expected: [] });

  const uniform = run({ pieces: [piece("jacket", [])], uniformGrades: { tyger_claws: "full" } });
  checks.push({ name: "affiliation — a full uniform reads on its own", actual: uniform.read, expected: ["tyger_claws"] });

  const twins = run({ pieces: [piece("Tiger jacket", ["#f2b134"]), piece("gold pants", ["#f2b134"])] });
  checks.push({ name: "affiliation — gangs that look alike are told apart by their signs", actual: twins.read, expected: ["tyger_claws"] });

  const chrome = run({ pieces: [piece("red vest", [RED]), piece("red pants", [RED])], chromeShown: ["borgware", "hidden_chrome"] });
  checks.push({ name: "affiliation — one coloured piece isn't their colours", actual: run({ pieces: [piece("Skull tee", [RED])] }).read, expected: [] });
  checks.push({ name: "affiliation — common chrome alone isn't the extra sign", actual: affiliationRead({ archetypeDefs, factions: { ...factions, maelstrom: { ...factions.maelstrom, signature: { chrome: ["fashionware"] } } }, types: booster, pieces: [piece("red vest", [RED]), piece("red pants", [RED])], chromeShown: ["fashionware"] }).read, expected: [] });
  checks.push({ name: "affiliation — chrome on show counts as a sign", actual: chrome.read, expected: ["maelstrom"] });

  // readFactionKeys: active affiliation vs the classic archetype mapping.
  checks.push({
    name: "affiliation — readFactionKeys: active read vs classic type mapping",
    actual: { active: [...readFactionKeys({ affiliation: { active: true, read: [] }, archetypes: booster }, factions)], classic: [...readFactionKeys({ archetypes: booster }, factions, { floor: 50 })].sort() },
    expected: { active: [], classic: ["maelstrom"] },
  });

  // Doors.
  const tokenData = (affiliation, archetypes = booster) => ({ styleScore: 300, tier: { number: 3, grade: "C" }, styles: { gangColors: 2 }, weapons: { visible: [], concealed: [] }, visibleChromeCount: 0, archetypes, affiliation, socialStats: { cool: 5, personalGrooming: 5, wardrobeAndStyle: 5, reputation: 2 } });
  const door = { hostileFactions: ["maelstrom"], requiredStyles: [], bannedStyles: [] };
  const plain = evaluateGate({ tokenData: tokenData({ active: true, read: [] }), criteria: door, factions });
  const flying = evaluateGate({ tokenData: tokenData({ active: true, read: ["maelstrom"] }), criteria: door, factions });
  const classic = evaluateGate({ tokenData: tokenData(undefined), criteria: door, factions });
  checks.push({
    name: "doors — hostile to Maelstrom: a plain booster passes, Maelstrom colours plus a sign don't (classic: the type alone did)",
    actual: { plain: plain.status, flying: flying.status, classic: classic.status },
    expected: { plain: "green", flying: "red", classic: "red" },
  });
  const lawDoor = evaluateGate({ tokenData: tokenData({ active: true, read: [] }, [{ key: "lawman_beat", parent: "lawman", label: "NCPD Beat Cop", confidence: 60 }]), criteria: { hostileTypes: ["lawman"] }, factions });
  checks.push({ name: "doors — a type-level rule: anything that reads as law", actual: lawDoor.status, expected: "red" });
  return checks;
}
