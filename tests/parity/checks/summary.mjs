/**
 * checks/summary.mjs — R2: the style summary (engine/summary.mjs).
 */

import { buildStyleSummary, summaryChanges, SUMMARY_VERSION } from "../../../scripts/engine/summary.mjs";
import { spotDv, threat, recognised, dripClass, concealment, fitVerdict, disguiseRoll } from "../../../scripts/engine/red-reads.mjs";
import { TUNABLES_DEFAULTS } from "../../../scripts/config/tunables.mjs";

export default function summaryChecks() {
  const T = TUNABLES_DEFAULTS;
  const heat = { value: 42, level: "HOT" };
  const reads = {
    actor: { id: "a1", uuid: "Actor.a1", name: "Byte" },
    view: "observed",
    heat,
    archetypes: [
      { key: "nomad_clan", label: "Nomad Clan", confidence: 71.4 },
      { key: "solo_merc", label: "Merc", confidence: 40 },
      { key: "techie_street", label: "Street Techie", confidence: 22 },
    ],
    vibes: { dominant: ["rugged", "practical"], descriptor: "rugged, practical" },
    collected: {
      parts: {
        jacket: { worn: true, id: "j", name: "Nomad Leathers", img: "j.svg", covered: false },
        top: { worn: true, id: "t", name: "Tee", img: null, covered: true },
        hats: { worn: false },
      },
    },
    red: {
      spot: spotDv(heat, T),
      threat: threat({ tier: "HIGH", value: 60 }, { cool: 6, reputation: 2 }, T),
      recognised: recognised(2, T),
      drip: dripClass([{ name: "Nomad Leathers", cost: 500 }], 0, T),
      conceal: concealment({ concealed: [{ id: "g", name: "Pistol" }], worn: [] }, T),
    },
  };
  const archetypeDefs = { nomad_clan: { parent: "nomad" } };
  const fit = fitVerdict({ district: { level: "FRIENDLY", name: "Badlands" } }, "gm", T);
  const disguise = disguiseRoll({ actor: { cool: 6, acting: 2 }, uniformGrade: null, asLabel: "Aldecaldos" }, T);
  const full = buildStyleSummary({
    reads, fit, disguise, archetypeDefs,
    observer: { kind: "street", value: "street", label: "The street" },
    lens: { tier: "partial", reveal: { archetype: true, archetypeRunnersUp: true, vibeDescriptor: true } },
    context: { districtKey: "BADLANDS", districtName: "Badlands" },
    slots: { jacket: "Jacket", top: "Top" },
  });

  const out = [];
  out.push({
    name: "summary — the four table answers in plain data",
    actual: {
      v: full.v,
      readAs: { key: full.readAs.key, parent: full.readAs.parent, confidence: full.readAs.confidence, runnersUp: full.readAs.runnersUp.length },
      fit: { verdict: full.fit.verdict, plus: full.fit.plus },
      spot: full.spot, heat: full.heat.band,
      threat: { band: full.threat.band, plus: full.threat.plus },
      drip: full.drip.category, conceal: full.conceal.status,
      outfit: Object.keys(full.outfit), covered: full.outfit.top.covered,
      disguise: { as: full.disguise.as, total: full.disguise.total },
      district: full.context.district.name,
    },
    expected: {
      v: SUMMARY_VERSION,
      readAs: { key: "nomad_clan", parent: "nomad", confidence: 71, runnersUp: 2 },
      fit: { verdict: "fits", plus: 1 },
      spot: { dv: 13, band: "hot" }, heat: "hot",
      threat: { band: "high", plus: 1 },
      drip: "expensive", conceal: "exposed",
      outfit: ["jacket", "top"], covered: true,
      disguise: { as: "Aldecaldos", total: 8 },
      district: "Badlands",
    },
  });

  const blind = buildStyleSummary({
    reads, lens: { tier: "failed", reveal: { archetype: false, archetypeRunnersUp: false, vibeDescriptor: false } },
  });
  out.push({
    name: "summary — the observer lens gates the read (a failed look shows nothing of the archetype or vibe)",
    actual: { label: blind.readAs.label, key: blind.readAs.key, vibes: blind.vibes, line: blind.vibeLine },
    expected: { label: "Can't get a read", key: null, vibes: [], line: null },
  });

  const json = JSON.stringify(full);
  out.push({
    name: "summary — small (≈1–2 KB), bands only, no colour values",
    actual: { small: json.length < 2500, noHex: !/#[0-9a-f]{6}\b/i.test(json), noDocs: !("items" in full) },
    expected: { small: true, noHex: true, noDocs: true },
  });

  const moved = buildStyleSummary({ reads: { ...reads, heat: { value: 80, level: "BLAZING" }, red: { ...reads.red, spot: spotDv({ level: "BLAZING" }, T) } } });
  out.push({
    name: "summary — changed fields for the hook (nothing changed → empty list)",
    actual: {
      changed: summaryChanges(buildStyleSummary({ reads }), moved).sort(),
      same: summaryChanges(buildStyleSummary({ reads }), buildStyleSummary({ reads })),
    },
    expected: { changed: ["heat", "spot"], same: [] },
  });
  return out;
}
