/**
 * services/red-context.mjs — the R1 readouts that need a context: where you are, which door, who's looking.
 *
 * `computeActorReads` already carries the context-free ones (reads.red: spot DV, threat, recognised, drip class,
 * concealment). This adds:
 *   computeFit(reads, ctx)          — fits / even / stands out for a district, a venue (scene gate) and an observer
 *   computeDisguiseRoll(reads, ctx) — passing as a faction: the Acting roll, its complement, what the observer rolls
 * The math is pure (engine/red-reads.mjs); this file only gathers inputs from config, settings and actors.
 */

import { MODULE_ID, SETTINGS } from "../constants.mjs";
import { districtFactionDanger, districtStyleFit } from "../engine/districts.mjs";
import { evaluateGate } from "../engine/scene-gate.mjs";
import { fitVerdict, observerStance, disguiseRoll, STANDS_OUT_MODES } from "../engine/red-reads.mjs";
import { matchSoftUniform } from "../engine/uniforms.mjs";
import { effectiveStats } from "../engine/collect.mjs";
import { getTunables } from "../config/tunables.mjs";
import { getEngineConfig } from "./engine-config.mjs";
import { getUniforms, uniformForGroup } from "./uniforms.mjs";
import { confidence as disguiseConfidence, applyScModsToDisguise, applyUniformToDisguise, registerForFaction, dc as disguiseDC, confidenceBand } from "../engine/disguise.mjs";
import { toneTaste, districtTone } from "../engine/auto-tone.mjs";
import { tokenDataFromReads } from "./style-reads.mjs";
import { readFactionKeys } from "../engine/affiliation.mjs";

/** The GM's "when a look stands out" setting (default: the GM's call). */
export function standsOutMode() {
  try {
    return globalThis.game?.settings?.get(MODULE_ID, SETTINGS.STANDS_OUT_MODE) ?? STANDS_OUT_MODES.GM;
  } catch {
    return STANDS_OUT_MODES.GM;
  }
}

/**
 * Fit for one moment.
 * @param {object} reads  computeActorReads output (observed view is the honest one for a door)
 * @param {object} [ctx]
 * @param {string} [ctx.districtKey]
 * @param {string} [ctx.gateKey]      a scene gate (venue) key
 * @param {{kind, factionKey?, label}} [ctx.observer]  resolveObserver output
 */
export function computeFit(reads, { districtKey = null, gateKey = null, gateResult = null, observer = null, config = getEngineConfig(), mode = standsOutMode(), tunables = getTunables() } = {}) {
  const factions = config.factions?.FACTIONS ?? {};
  const top = reads.archetypes?.[0];
  let district = null;
  const d = districtKey ? config.districts?.[districtKey] : null;
  if (d) {
    const danger = districtFactionDanger({
      playerArchetypeKey: top?.key, playerFactionKeys: reads.affiliation?.active ? readFactionKeys(reads, factions) : null, district: d, factions,
      roleData: reads.collected?.roleData, roleProfiles: config.factions?.ROLE_PROFILES, tunables,
    });
    // Tone and register (2026-11-12): the street's taste and how dressed up it usually is nudge the style score.
    const DT = tunables.tone?.district ?? {};
    const dt = districtTone(d, tunables.tone ?? {});
    const taste = toneTaste(reads.vibes?.leading ?? [], dt);
    const regOff = reads.formality?.counted ? Math.max(0, Math.abs(reads.formality.register - dt.register) - (DT.registerTolerance ?? 1)) : 0;
    const nudge = taste.score * (DT.toneWorth ?? 10) - regOff * (DT.registerWorth ?? 10);
    const styleScore = districtStyleFit(reads.collected?.styles ?? {}, d).currentScore + nudge;
    const notes = [
      ...taste.liked.map((t) => `${t} suits it`), ...taste.disliked.map((t) => `${t} doesn't`),
      ...(regOff ? [`dressed ${reads.formality.register > dt.register ? "up" : "down"} for it`] : []),
    ];
    district = { name: d.name ?? districtKey, level: danger.level, styleScore, toneNotes: notes };
  }
  let gate = null;
  const g = gateKey ? config.sceneGates?.gates?.[gateKey] : null;
  if (g && gateResult) {
    gate = { name: g.name ?? gateKey, status: gateResult.status, issues: gateResult.issues };
  } else if (g) {
    const verdict = evaluateGate({ tokenData: tokenDataFromReads(reads.actor, reads), criteria: g.criteria ?? {}, factions, tunables });
    gate = { name: g.name ?? gateKey, status: verdict.status, issues: verdict.issues };
  }
  let obs = null;
  if (observer?.factionKey) {
    obs = { label: observer.label, stance: observerStance({ readArchetypeKey: top?.key, readFactionKeys: reads.affiliation?.active ? readFactionKeys(reads, factions) : null, observerFactionKey: observer.factionKey, factions }) };
  }
  return fitVerdict({ district, gate, observer: obs }, mode, tunables);
}

/**
 * Passing as a faction: the Acting roll and what the observer rolls against it.
 * @param {object} reads  computeActorReads output (the outfit being worn or staged)
 * @param {object} ctx
 * @param {string} ctx.factionKey      who they're passing as
 * @param {object} [ctx.observerActor] a specific observer; else the generic street observer
 */
export function computeDisguiseRoll(reads, { factionKey, observerActor = null, config = getEngineConfig(), tunables = getTunables() } = {}) {
  const faction = config.factions?.FACTIONS?.[factionKey];
  const uniform = factionKey ? uniformForGroup(getUniforms(), factionKey) : null;
  const match = uniform?.soft
    ? matchSoftUniform({ collected: reads.collected, cyberwareData: reads.cyberwareData, scMods: reads.scMods, signature: uniform.soft })
    : null;
  // How well the look reads as the part: the faction-fit score, gear injections and the group's uniform.
  let look = null;
  if (faction) {
    const conf = disguiseConfidence({ collected: reads.collected, cyberwareData: reads.cyberwareData, targetFactionKey: factionKey, factions: config.factions.FACTIONS, archetypes: config.factions.FACTION_ARCHETYPES, tunables });
    const inj = applyScModsToDisguise({ confidence: conf.confidence, label: conf.label, dcTarget: disguiseDC(conf.confidence, null, tunables).dc, scMods: reads.scMods, targetFactionKey: factionKey, tunables });
    const uni0 = applyUniformToDisguise({ confidence: inj.confidence, label: inj.label, uniformMatch: match, tunables });
    // Register (2026-11-12): passing as a corp suit in sweats fails on register alone.
    const reg = registerForFaction({ confidence: uni0.confidence, label: uni0.label }, reads.formality, faction, config.factions.FACTION_ARCHETYPES, tunables);
    const want = reg.expectedRegister;
    const uni = reg.applied ? reg : uni0;
    // A3: the target's signature showing (its colours, motifs, pieces…) makes the costume more convincing.
    const aff = reads.affiliation?.entries?.find((e) => e.key === factionKey);
    const sigBonus = aff ? Math.min(tunables.affiliation.disguise.max, (aff.read ? tunables.affiliation.disguise.read : 0) + aff.signs.length * tunables.affiliation.disguise.perSign) : 0;
    const value = Math.min(100, Math.round(uni.confidence + sigBonus));
    const need = (conf.need ?? []).slice(0, 3);
    if (reg?.applied) need.unshift(`dress ${["intimate", "casual", "street", "formal", "ceremonial"][want]}`);
    look = { confidence: value, label: confidenceBand(value, tunables), need: need.slice(0, 3), remove: (conf.remove ?? []).slice(0, 3), registerPenalty: reg?.applied ? reg.formalityPenalty : 0 };
  }
  const G = tunables.observer.generic;
  const o = observerActor ? effectiveStats(observerActor) : null;
  return disguiseRoll({
    look,
    actor: reads.collected?.effectiveStats ?? {},
    observer: o
      ? { int: o.int, perception: o.perception, emp: o.emp, humanPerception: o.humanPerception }
      : { int: G.int, perception: G.perception, emp: G.int, humanPerception: G.perception },
    uniformGrade: match?.grade ?? null,
    asLabel: faction?.label ?? factionKey,
  }, tunables);
}
