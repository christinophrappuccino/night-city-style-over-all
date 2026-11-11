/**
 * checks/config-integrity.mjs — every faction key the seeds USE must be DEFINED (R0, 2026-11-11).
 *
 * An undefined key never matches (district friend/foe, gate hostiles, rivals/allies) and shows as a raw id,
 * so it silently kills a rule. PENDING lists the canon factions the seeds reference but don't define yet;
 * they wait on the GM's call (release seeds or the private Night City 2045 pack). Anything else fails.
 */

import FACTIONS_CONFIG from "../../../scripts/config/factions.mjs";
import DISTRICTS from "../../../scripts/config/districts.mjs";
import SCENE_GATES from "../../../scripts/config/scene-gates.mjs";

const PENDING = []; // all four defined in the 2045 pass (2026-11-11)

export default function configIntegrityChecks() {
  const factions = FACTIONS_CONFIG.FACTIONS;
  const used = new Map(); // key → first place it's used
  const use = (key, where) => { if (key && !used.has(key)) used.set(key, where); };
  for (const [dk, d] of Object.entries(DISTRICTS)) {
    for (const role of ["controlling", "friendly", "hostile"]) for (const k of d.factions?.[role] ?? []) use(k, `district ${dk}.${role}`);
  }
  for (const [gk, g] of Object.entries(SCENE_GATES.gates)) {
    for (const k of g.criteria?.hostileFactions ?? []) use(k, `gate ${gk}.hostileFactions`);
    use(g.criteria?.factionCheck, `gate ${gk}.factionCheck`);
  }
  for (const [fk, f] of Object.entries(factions)) {
    for (const k of f.rivals ?? []) use(k, `faction ${fk}.rivals`);
    for (const k of f.allies ?? []) use(k, `faction ${fk}.allies`);
  }
  const undefinedKeys = [...used.keys()].filter((k) => !factions[k]);
  return [{
    name: "config — every faction key used in districts / gates / rivals / allies is defined (bar the GM-pending canon four)",
    actual: undefinedKeys.filter((k) => !PENDING.includes(k)).map((k) => `${k} (${used.get(k)})`),
    expected: [],
  }];
}
