/**
 * checks/red-reads.mjs — R1: the table readouts in Cyberpunk RED's numbers (engine/red-reads.mjs).
 */

import {
  spotDv, threat, recognised, fitVerdict, observerStance, dripClass, disguiseRoll, concealment, STANDS_OUT_MODES,
} from "../../../scripts/engine/red-reads.mjs";
import { TUNABLES_DEFAULTS } from "../../../scripts/config/tunables.mjs";

export default function redReadsChecks() {
  const T = TUNABLES_DEFAULTS;
  const checks = [];

  checks.push({
    name: "red.spotDv — heat bands map onto RED's DV ladder (hotter = easier to spot)",
    actual: ["COLD", "WARM", "HOT", "BLAZING", undefined].map((level) => spotDv({ level, value: 0 }, T).dv),
    expected: [17, 15, 13, 9, 17],
  });

  const t = (tier) => threat({ tier, value: 50 }, { cool: 6, reputation: 3 }, T);
  checks.push({
    name: "red.threat — high and extreme complement Facedown (+1); base is COOL + Rep",
    actual: { low: t("LOW").plus, mod: t("MODERATE").plus, high: t("HIGH").plus, ext: t("EXTREME").plus, base: t("HIGH").facedownBase, band: t("EXTREME").band },
    expected: { low: 0, mod: 0, high: 1, ext: 1, base: 10, band: "extreme" },
  });

  checks.push({
    name: "red.recognised — 1d10 under Rep = heard of you; Rep 7 = known on sight (core p.193)",
    actual: [0, 1, 4, 7, -5].map((r) => ({ chance: recognised(r, T).chance, onSight: recognised(r, T).onSight })),
    expected: [
      { chance: 0, onSight: false }, { chance: 0, onSight: false }, { chance: 0.3, onSight: false },
      { chance: 0.6, onSight: true }, { chance: 0.4, onSight: false },
    ],
  });

  const fit = (ctx, mode) => fitVerdict(ctx, mode, T);
  checks.push({
    name: "red.fit — any 'against' means stands out; a net 'for' means fits (+1 to social skills)",
    actual: {
      friendly: fit({ district: { level: "FRIENDLY" } }).verdict,
      hostile: fit({ district: { level: "FRIENDLY" }, gate: { status: "red" } }).verdict,
      styleFits: fit({ district: { level: "NEUTRAL", styleScore: 40 } }).verdict,
      styleOut: fit({ district: { level: "NEUTRAL", styleScore: -40 } }).verdict,
      even: fit({ gate: { status: "yellow" } }).verdict,
      none: fit({}).verdict,
      plus: fit({ observer: { stance: "ally" } }).plus,
    },
    expected: { friendly: "fits", hostile: "out", styleFits: "fits", styleOut: "out", even: "even", none: "even", plus: 1 },
  });
  checks.push({
    name: "red.fit — stands-out follows the GM's setting (GM call · flat penalty · DV step)",
    actual: [STANDS_OUT_MODES.GM, STANDS_OUT_MODES.PENALTY, STANDS_OUT_MODES.DV_STEP, "nonsense"].map((m) => {
      const r = fit({ observer: { stance: "rival" } }, m);
      return { mode: r.mode, minus: r.minus, dvUp: r.dvUp };
    }),
    expected: [
      { mode: "gm", minus: 0, dvUp: 0 }, { mode: "penalty", minus: 2, dvUp: 0 },
      { mode: "dvStep", minus: 0, dvUp: 2 }, { mode: "gm", minus: 0, dvUp: 0 },
    ],
  });

  const factions = {
    claws: { archetype: "gang_organized", rivals: ["maels"], allies: ["nccs"] },
    maels: { archetype: "gang_chrome", rivals: [], allies: [] },
    nccs: { archetype: "corpo_suit", rivals: [], allies: [] },
  };
  checks.push({
    name: "red.observerStance — rivals either side, own archetype or allies = ally",
    actual: {
      rival: observerStance({ readArchetypeKey: "gang_chrome", observerFactionKey: "claws", factions }),
      rivalOtherSide: observerStance({ readArchetypeKey: "gang_organized", observerFactionKey: "maels", factions: { ...factions, maels: { archetype: "gang_chrome", rivals: [], allies: [] }, claws: { ...factions.claws } } }),
      ally: observerStance({ readArchetypeKey: "corpo_suit", observerFactionKey: "claws", factions }),
      own: observerStance({ readArchetypeKey: "gang_organized", observerFactionKey: "claws", factions }),
      neutral: observerStance({ readArchetypeKey: "nomad_clan", observerFactionKey: "claws", factions }),
    },
    expected: { rival: "rival", rivalOtherSide: "rival", ally: "ally", own: "ally", neutral: "neutral" },
  });

  const pieces = [
    { name: "Jacket", cost: 600 }, { name: "Boots", cost: 500 }, { name: "Shades", cost: 400 },
    { name: "Tee", cost: 20 }, { name: "Coat (covered)", cost: 9000, covered: true },
  ];
  checks.push({
    name: "red.dripClass — average of the 3 priciest VISIBLE pieces → RED price category",
    actual: { cat: dripClass(pieces, 2, T).category, grade: dripClass(pieces, 2, T).grade, avg: dripClass(pieces, 2, T).average, none: dripClass([], 0, T).category },
    expected: { cat: "expensive", grade: 5, avg: 500, none: null },
  });

  const d = disguiseRoll({
    actor: { cool: 7, acting: 4, wardrobeAndStyle: 5, personalGrooming: 3 },
    observer: { int: 6, perception: 5, emp: 4, humanPerception: 6 },
    uniformGrade: "full", asLabel: "Tyger Claws",
  }, T);
  checks.push({
    name: "red.disguiseRoll — Acting (COOL + Acting) sets the DV; a full set complements +1; observer bases",
    actual: { base: d.actingBase, total: d.total, complement: d.complement, observer: d.observer },
    expected: { base: 11, total: 12, complement: 1, observer: { identity: 10, costume: 11 } },
  });

  const gun = [{ id: "g", name: "Heavy Pistol" }];
  const coat = (wearMode) => ({ name: "Long Coat", layer: 3, regions: ["torso", "arms"], coverage: "major", effectiveCoverage: wearMode === "open" ? "partial" : "major", wearMode });
  const shirt = { name: "Shirt", layer: 1, regions: ["torso"], coverage: "partial", effectiveCoverage: "partial", wearMode: "none" };
  checks.push({
    name: "red.concealment — a closed outer layer hides it, an open one prints, a bare shirt doesn't count",
    actual: {
      closed: concealment({ concealed: gun, worn: [shirt, coat("closed")] }, T).status,
      open: concealment({ concealed: gun, worn: [shirt, coat("open")] }, T).status,
      bare: concealment({ concealed: gun, worn: [shirt] }, T).status,
      nothing: concealment({ concealed: [], worn: [shirt] }, T).status,
      base: concealment({ concealed: gun, worn: [coat("closed")], carrier: { int: 6, concealReveal: 3 } }, T).carrierBase,
    },
    expected: { closed: "hidden", open: "prints", bare: "exposed", nothing: "none", base: 9 },
  });

  checks.push({
    name: "red.* — every readout is an explainable result",
    actual: [spotDv({ level: "HOT" }, T), threat({ tier: "LOW" }, {}, T), recognised(3, T), fit({}), dripClass([], 0, T), d, concealment({}, T)]
      .every((r) => "value" in r && typeof r.label === "string" && typeof r.blurb === "string" && Array.isArray(r.components) && typeof r.tunablesApplied === "object"),
    expected: true,
  });

  return checks;
}

// ── R1 coverings (engine/cyberware.mjs) ─────────────────────────────────────
import { analyzeCyberware } from "../../../scripts/engine/cyberware.mjs";
import CYBERWARE from "../../../scripts/config/cyberware.mjs";

export function coveringChecks() {
  const actor = { system: { stats: { emp: { value: 6, max: 6 } } } };
  const cw = (name, opts = {}) => ({
    id: name, name, type: "cyberware", effects: [], flags: {},
    system: { type: "cyberArm", isInstalled: true, isFoundational: !!opts.limb, humanityLoss: { static: 0 } },
  });
  const read = (items) => {
    const r = analyzeCyberware(actor, CYBERWARE, { items });
    const arms = r.all.filter((c) => c.isFoundational);
    return { cats: arms.map((a) => a.category), weights: arms.map((a) => a.chromeWeight), covering: arms.map((a) => a.covering ?? null) };
  };
  return [{
    name: "red.coverings — RealSkinn reads one cyberarm as flesh, SuperChrome makes one flashier, bare stays chrome",
    actual: {
      bare: read([cw("Standard Cyberarm", { limb: true })]),
      skinned: read([cw("Standard Cyberarm", { limb: true }), cw("Realskinn Covering (Cyber Arm)")]),
      twoArmsOneSkin: read([cw("Standard Cyberarm", { limb: true }), cw("Standard Cyberarm", { limb: true }), cw("Realskinn Covering (Cyber Arm)")]).cats,
      shiny: read([cw("Standard Cyberarm", { limb: true }), cw("Superchrome® Covering (Cyber Arm)")]),
    },
    expected: {
      bare: { cats: ["visible_chrome"], weights: [3], covering: [null] },
      skinned: { cats: ["hidden_chrome"], weights: [0], covering: ["RealSkinn"] },
      twoArmsOneSkin: ["hidden_chrome", "visible_chrome"],
      shiny: { cats: ["visible_chrome"], weights: [4], covering: ["SuperChrome"] },
    },
  }];
}

import { redD10, scanThresholds } from "../../../scripts/engine/perception.mjs";
import { TUNABLES_DEFAULTS as TD } from "../../../scripts/config/tunables.mjs";

export function redDieChecks() {
  return [
    {
      name: "red.d10 — a 10 explodes, a 1 fumbles, anything else stands",
      actual: [redD10(7), redD10(10, 6), redD10(1, 4), redD10(10)].map((r) => [r.total, r.crit, r.needsSecond]),
      expected: [[7, null, false], [16, "success", false], [-3, "failure", false], [10, "success", true]],
    },
    {
      name: "red.scan — style scan thresholds sit on RED's DV ladder (13 / 15 / 17)",
      actual: scanThresholds(0, TD),
      expected: { minimal: 13, partial: 15, full: 17, coolShift: 0 },
    },
  ];
}
