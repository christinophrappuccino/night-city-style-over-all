/**
 * checks/content-pack.mjs — R4: content packs merge into custom content, update in place, and come back out.
 */

import {
  validatePack, mergePackIntoCustom, mergePackList, removePackFromCustom, removePackFromList, exportHomebrewPack, PACK_FORMAT,
} from "../../../scripts/services/content-pack.mjs";
import { sceneContext } from "../../../scripts/engine/summary.mjs";

export default function contentPackChecks() {
  const pack = {
    format: PACK_FORMAT, version: 1, id: "nc2045", name: "NC 2045",
    custom: {
      factions: {
        tyger_claws: { identifiers: "logo jewellery", palette: ["#ff0033", "#111111"] },
        neon_saints: { label: "Neon Saints", homebrew: true, archetype: "gang_street", rivals: ["tyger_claws", "ghosts"], allies: [] },
      },
      districts: { KABUKI: { securityCode: { level: 4, responder: "Tyger Claws", intensity: "Medium" }, streetRules: ["Outsiders lose."] } },
      gates: {}, brands: {},
    },
    shops: [{ id: "cutting_edge", name: "The Cutting Edge" }],
    trends: [], uniforms: [], items: [{ name: "Oni mask", type: "clothing" }],
  };
  const factions = { tyger_claws: {}, maelstrom: {} };
  const v = validatePack(pack, { factions });
  const mine = { factions: { tyger_claws: { disguiseDifficulty: 3 }, my_crew: { label: "Mine", homebrew: true } } };
  const first = mergePackIntoCustom(mine, pack);
  const again = mergePackIntoCustom(first.custom, { ...pack, custom: { factions: { neon_saints: { label: "Neon Saints v2", homebrew: true } } } });
  const overwrite = mergePackIntoCustom(mine, pack, { keepMine: false });
  const removed = removePackFromCustom(first.custom, "nc2045");
  const list = mergePackList([{ id: "mine" }, { id: "cutting_edge", name: "my version" }], pack.shops, "nc2045");

  return [
    {
      name: "packs — validation: format, id, unknown faction refs warned (not fatal)",
      actual: {
        ok: v.ok, warn: v.warnings.some((w) => w.includes('"ghosts"')), counts: v.counts,
        bad: validatePack({ format: "x" }).ok, noId: validatePack({ format: PACK_FORMAT, version: 1 }).errors.length > 0,
      },
      expected: { ok: true, warn: true, counts: { factions: 2, districts: 1, gates: 0, brands: 0, shops: 1, trends: 0, uniforms: 0, items: 1 }, bad: false, noId: true },
    },
    {
      name: "packs — import keeps the GM's own entries, tags what it brings, records the pack",
      actual: {
        claws: first.custom.factions.tyger_claws, saints: first.custom.factions.neon_saints._pack, mineKept: !!first.custom.factions.my_crew,
        skipped: first.skipped, added: first.added, district: first.custom.districts.KABUKI.securityCode.level, meta: first.custom._packs.nc2045.name,
      },
      expected: {
        claws: { disguiseDifficulty: 3 }, saints: "nc2045", mineKept: true,
        skipped: ["factions.tyger_claws"], added: 2, district: 4, meta: "NC 2045",
      },
    },
    {
      name: "packs — re-import replaces the pack's previous version (dropped entries go); 'overwrite' replaces the GM's",
      actual: { v2: again.custom.factions.neon_saints.label, updated: again.updated, dropped: again.custom.districts.KABUKI ?? null, overwrite: overwrite.custom.factions.tyger_claws.identifiers },
      expected: { v2: "Neon Saints v2", updated: 1, dropped: null, overwrite: "logo jewellery" },
    },
    {
      name: "packs — remove takes out exactly what the pack brought",
      actual: { keys: Object.keys(removed.factions).sort(), district: removed.districts.KABUKI ?? null, meta: removed._packs.nc2045 ?? null },
      expected: { keys: ["my_crew", "tyger_claws"], district: null, meta: null },
    },
    {
      name: "packs — lists merge by id (the GM's same-id entry kept) and remove by tag",
      actual: { ids: list.list.map((x) => x.id), kept: list.list[1].name, skipped: list.skipped, after: removePackFromList([{ id: "a", _pack: "nc2045" }, { id: "b" }], "nc2045").map((x) => x.id) },
      expected: { ids: ["mine", "cutting_edge"], kept: "my version", skipped: ["cutting_edge"], after: ["b"] },
    },
    {
      name: "packs — export shares only the GM's own work",
      actual: Object.keys(exportHomebrewPack(first.custom, { shops: list.list }).custom.factions).sort(),
      expected: ["my_crew", "tyger_claws"],
    },
    {
      name: "packs — scene context carries a pack's security code, street rules and door notes",
      actual: sceneContext({ districtKey: "KABUKI", gateKey: "x" }, {
        districts: { KABUKI: { name: "Kabuki", securityCode: { level: 4, responder: "Claws", intensity: "Medium" }, streetRules: ["Outsiders lose."] } },
        sceneGates: { gates: { x: { name: "Delphi X", criteria: { notes: "Claws club." } } } },
      }),
      expected: { districtKey: "KABUKI", districtName: "Kabuki", securityCode: { level: 4, responder: "Claws", intensity: "Medium" }, streetRules: ["Outsiders lose."], gateName: "Delphi X", venueNotes: "Claws club." },
    },
  ];
}
