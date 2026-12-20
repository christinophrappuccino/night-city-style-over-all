/**
 * checks/refresh-filter.mjs — R0 performance: which actor updates repaint the Style windows.
 */

import { classifyActorChange, woundBand, changedPaths } from "../../../scripts/services/refresh-filter.mjs";
import { TUNABLES_DEFAULTS } from "../../../scripts/config/tunables.mjs";

export default function refreshFilterChecks() {
  const T = TUNABLES_DEFAULTS;
  return [
    {
      name: "refresh — HP ticks are 'hp' (band-gated); token/other-module/death-save churn is 'none'",
      actual: {
        hp: classifyActorChange({ _id: "a", system: { derivedStats: { hp: { value: 31 } } } }),
        wound: classifyActorChange({ system: { derivedStats: { currentWoundState: "seriouslyWounded", hp: { value: 12 } } } }),
        token: classifyActorChange({ _id: "a", prototypeToken: { name: "x" }, _stats: { modifiedTime: 1 } }),
        otherFlags: classifyActorChange({ flags: { "some-hud": { pinned: true } } }),
        deathSave: classifyActorChange({ system: { derivedStats: { deathSave: { value: 2 } } } }),
        luck: classifyActorChange({ system: { stats: { luck: { value: 3 } } } }),
      },
      expected: { hp: "hp", wound: "hp", token: "none", otherFlags: "none", deathSave: "none", luck: "none" },
    },
    {
      name: "refresh — stats, Humanity, Reputation, wealth, our own flags and HP+stat mixes are 'full'",
      actual: {
        cool: classifyActorChange({ system: { stats: { cool: { value: 8 } } } }),
        humanity: classifyActorChange({ system: { derivedStats: { humanity: { value: 40 } } } }),
        rep: classifyActorChange({ system: { reputation: { value: 4 } } }),
        wealth: classifyActorChange({ system: { wealth: { value: 900 } } }),
        ours: classifyActorChange({ flags: { "night-city-style-over-all": { overrides: { archetype: "solo" } } } }),
        mixed: classifyActorChange({ system: { derivedStats: { hp: { value: 3 } }, stats: { body: { value: 7 } } } }),
        name: classifyActorChange({ name: "Byte" }),
      },
      expected: { cool: "full", humanity: "full", rep: "full", wealth: "full", ours: "full", mixed: "full", name: "full" },
    },
    {
      name: "refresh — wound bands follow the 25/50/75 % cuts in the tunables",
      actual: [40, 30, 20, 15, 10, 5, 0].map((v) => woundBand({ value: v, max: 40 }, T)),
      expected: [0, 1, 2, 2, 3, 3, 3],
    },
    {
      name: "refresh — changedPaths flattens to dotted leaves",
      actual: changedPaths({ a: { b: 1, c: { d: 2 } }, e: [1] }),
      expected: ["a.b", "a.c.d", "e"],
    },
  ];
}
