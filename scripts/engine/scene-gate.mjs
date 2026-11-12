/**
 * scene-gate.mjs — venue entry check: does a character meet a gate's criteria?
 *
 * Pure; consumes a per-token read (tokenData) + a gate's criteria + the factions
 * registry. Returns the Phase 82 {status, issues} where status is green/yellow/red
 * and issues carry severity + message. Confidence floors come from Tunables (gm).
 *
 * Ports: GMDashboardApp.evaluateGate.
 * Spec: SC-Module-Architecture-Guide.md §29.1 (Stage 5), §4.1, §18
 */

import { getTunables } from "../config/tunables.mjs";
import { readFactionKeys } from "./affiliation.mjs";
import { formatStyleName } from "./recommendations.mjs";
import { FORMALITY_LABELS } from "../constants.mjs";

// tier number → grade label (display map, mirrors config TIERS grades).
const TIER_TO_GRADE = { 1: "F", 2: "D", 3: "C", 4: "B", 5: "A", 6: "S", 7: "S+", 8: "SS", 9: "SSS" };

/**
 * @param {object} p
 * @param {object} p.tokenData  { styleScore, tier{number,grade}, styles, weapons{visible,concealed},
 *   visibleChromeCount, archetypes[{key,confidence}], socialStats }
 * @param {object} p.criteria   a gate's criteria block (scene-gates config)
 * @param {object} p.factions   FACTIONS registry (for hostileFactions / factionCheck)
 * @param {object} [p.tunables]
 * @returns {{status:'green'|'yellow'|'red', issues:{type,msg,severity}[]}}
 */
export function evaluateGate({ tokenData, criteria, factions = null, tunables = getTunables() }) {
  const G = tunables.gm;
  const issues = [];
  let status = "green";
  const flagRed = (type, msg) => { issues.push({ type, msg, severity: "red" }); status = "red"; };
  const flagYellow = (type, msg) => { issues.push({ type, msg, severity: "yellow" }); if (status !== "red") status = "yellow"; };

  // Style score band.
  if (criteria.minStyleScore && tokenData.styleScore < criteria.minStyleScore)
    flagRed("score", `Style ${tokenData.styleScore}, below the door's minimum of ${criteria.minStyleScore}`);
  if (criteria.maxStyleScore && tokenData.styleScore > criteria.maxStyleScore)
    flagYellow("score", `Style ${tokenData.styleScore}, over the door's maximum of ${criteria.maxStyleScore}: too flashy`);

  // Tier.
  if (criteria.minTier && tokenData.tier.number < criteria.minTier)
    flagRed("tier", `Grade ${tokenData.tier.grade || "F"} below required ${TIER_TO_GRADE[criteria.minTier] || "F"}`);

  // Required / banned styles.
  if (criteria.requiredStyles?.length) {
    const missing = criteria.requiredStyles.filter((s) => !tokenData.styles[s]);
    if (missing.length) flagRed("style", `Missing required style${missing.length > 1 ? "s" : ""}: ${missing.map(formatStyleName).join(", ")}`);
  }
  if (criteria.bannedStyles?.length) {
    const found = criteria.bannedStyles.filter((s) => tokenData.styles[s]);
    if (found.length) flagRed("style", `Banned style${found.length > 1 ? "s" : ""}: ${found.map(formatStyleName).join(", ")}`);
  }

  // Weapons.
  const visWeapons = tokenData.weapons?.visible?.length || 0;
  const concWeapons = tokenData.weapons?.concealed?.length || 0;
  if (criteria.visibleWeaponsPolicy === "banned" && visWeapons > 0)
    flagRed("weapon", `${visWeapons} visible weapon${visWeapons > 1 ? "s" : ""} — not allowed`);
  if (criteria.concealedWeaponsPolicy === "banned" && concWeapons > 0)
    flagYellow("weapon", "Concealed weapons detected — not allowed");

  // Chrome.
  const vc = tokenData.visibleChromeCount || 0;
  // One line per problem (design pass 2): "banned" already covers a max of 0, and "required" already covers none at all.
  const chromeBanned = criteria.visibleChromePolicy === "banned" && vc > 0;
  const chromeMissing = criteria.visibleChromePolicy === "required" && vc === 0;
  if (chromeBanned) flagRed("chrome", `${vc} visible chrome — not allowed`);
  if (chromeMissing) flagYellow("chrome", "No visible chrome — expected here");
  if (!chromeBanned && criteria.maxVisibleChrome !== null && criteria.maxVisibleChrome !== undefined && vc > criteria.maxVisibleChrome)
    flagRed("chrome", `${vc} visible chrome exceeds max ${criteria.maxVisibleChrome}`);
  if (!chromeMissing && criteria.minVisibleChrome && vc < criteria.minVisibleChrome)
    flagYellow("chrome", `Only ${vc} visible chrome — minimum ${criteria.minVisibleChrome}`);

  // Faction reads.
  // A3: with the affiliation read on, only factions someone actually reads as (colours plus a sign); classic: their type.
  if (criteria.hostileFactions?.length && factions) {
    const playerFactionKeys = readFactionKeys(tokenData, factions, { floor: G.factionReadConfidenceFloor, top: 3 });
    const hostileMatch = criteria.hostileFactions.filter((hf) => playerFactionKeys.has(hf));
    if (hostileMatch.length) flagRed("faction", `Reads as ${hostileMatch.map((k) => factions[k]?.label || k).join(", ")} — hostile here`);
  }
  if (criteria.factionCheck && factions) {
    const targetFaction = factions[criteria.factionCheck];
    if (targetFaction) {
      const matchesTarget = tokenData.affiliation?.active
        ? (tokenData.affiliation.read ?? []).includes(criteria.factionCheck)
        : tokenData.archetypes.some((a) => a.key === targetFaction.archetype && (a.confidence ?? 0) >= G.gate.factionCheckMinConfidence);
      if (!matchesTarget) flagYellow("faction", `Doesn't read as ${targetFaction.label}`);
    }
  }

  // Type-level door rules (A3): "anything that reads as law". Matches the top type read's archetype or its family.
  if (criteria.hostileTypes?.length) {
    const top = (tokenData.archetypes ?? []).find((a) => !a.isUnaffiliated && (a.confidence ?? 0) >= G.factionReadConfidenceFloor);
    const hit = top && criteria.hostileTypes.find((x) => x === top.key || x === top.parent);
    if (hit) flagRed("type", `Reads as ${top.label} — ${String(hit).replace(/_/g, " ")} isn't welcome here`);
  }

  // Dress code (§28, M9.1). criteria.formality = target register (two-sided: a
  // gala flags rags AND a dive flags a gown); criteria.minFormality = floor only.
  const F = tunables.formality;
  const register = tokenData.formality?.register ?? F.defaultRegister;
  const regLabel = FORMALITY_LABELS[register] ?? `${register}`;
  if (criteria.formality != null) {
    const distance = Math.abs(register - criteria.formality);
    const targetLabel = FORMALITY_LABELS[criteria.formality] ?? `${criteria.formality}`;
    const direction = register < criteria.formality ? "underdressed" : "overdressed";
    if (distance >= F.gate.redAt)
      flagRed("formality", `Reads ${regLabel} — dress code is ${targetLabel}, badly ${direction}`);
    else if (distance >= F.gate.yellowAt)
      flagYellow("formality", `Reads ${regLabel} — dress code is ${targetLabel}, slightly ${direction}`);
  }
  if (criteria.minFormality != null && register < criteria.minFormality)
    flagRed("formality", `Reads ${regLabel} — requires at least ${FORMALITY_LABELS[criteria.minFormality] ?? criteria.minFormality}`);

  // Social-stat gates.
  const ss = tokenData.socialStats || { cool: 0, personalGrooming: 0, wardrobeAndStyle: 0, reputation: 0 };
  if (criteria.minCool && ss.cool < criteria.minCool) flagYellow("stat", `COOL ${ss.cool} below minimum ${criteria.minCool} — lacks composure`);
  if (criteria.minRep && ss.reputation < criteria.minRep) flagRed("stat", `Rep ${ss.reputation} below minimum ${criteria.minRep} — nobody knows them`);
  if (criteria.maxRep && ss.reputation > criteria.maxRep) flagYellow("stat", `Rep ${ss.reputation} exceeds max ${criteria.maxRep} — too recognizable, draws heat`);
  if (criteria.minGrooming && ss.personalGrooming < criteria.minGrooming) flagYellow("stat", `Grooming ${ss.personalGrooming} below minimum ${criteria.minGrooming} — presentation too rough`);
  if (criteria.minWS && ss.wardrobeAndStyle < criteria.minWS) flagYellow("stat", `W&S ${ss.wardrobeAndStyle} below minimum ${criteria.minWS} — doesn't know the dress code`);

  if (issues.length === 0) issues.push({ type: "pass", msg: "All clear — fits the scene perfectly", severity: "green" });
  return { status, issues };
}
