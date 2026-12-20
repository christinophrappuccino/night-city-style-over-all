/**
 * checks/registry-overlay.mjs — schema 3: built-in registries + the GM's custom content, and migration 003's
 * conversion of an old whole-stored registry.
 */

import {
  applyOverlay, overlayValueFor, buildRegistries, convertSavedMap, fingerprint, normalizeFactionList,
} from "../../../scripts/services/registry-overlay.mjs";
import FACTIONS from "../../../scripts/config/factions.mjs";
import DISTRICTS from "../../../scripts/config/districts.mjs";
import SCENE_GATES from "../../../scripts/config/scene-gates.mjs";
import BRANDS from "../../../scripts/config/brands.mjs";
import { LEGACY_SEED_PRINTS } from "../../../scripts/data/migrations/legacy-seed-prints.mjs";

export default function registryOverlayChecks() {
  const checks = [];
  const seed = {
    a: { label: "A", rivals: ["b"], allies: [], disguiseDifficulty: 2 },
    b: { label: "B", rivals: ["a"], allies: [], disguiseDifficulty: 3 },
  };

  const live = applyOverlay(seed, {
    a: { disguiseDifficulty: 4 },                            // edit: one field
    b: null,                                                 // hidden
    mine: { label: "Mine", homebrew: true, rivals: ["a"] },  // homebrew
  });
  checks.push({
    name: "overlay — edits merge over the built-in, null hides, homebrew is whole",
    actual: { a: live.a, hasB: "b" in live, mine: live.mine.label, seedUntouched: seed.a.disguiseDifficulty },
    expected: { a: { label: "A", rivals: ["b"], allies: [], disguiseDifficulty: 4 }, hasB: false, mine: "Mine", seedUntouched: 2 },
  });

  checks.push({
    name: "overlay — saving stores only the diff; reordered lists aren't an edit; no change drops the key",
    actual: {
      diff: overlayValueFor(seed, "a", { ...seed.a, disguiseDifficulty: 5 }),
      reorder: overlayValueFor(seed, "a", { ...seed.a, rivals: ["b"] }),
      homebrew: overlayValueFor(seed, "new", { label: "New" }),
      hideBuiltIn: overlayValueFor(seed, "a", null),
      deleteHomebrew: overlayValueFor(seed, "new", null),
    },
    expected: { diff: { disguiseDifficulty: 5 }, reorder: undefined, homebrew: { label: "New", homebrew: true }, hideBuiltIn: null, deleteHomebrew: undefined },
  });

  const empty = buildRegistries({ factions: FACTIONS, districts: DISTRICTS, sceneGates: SCENE_GATES, brands: BRANDS });
  checks.push({
    name: "overlay — empty custom content = the built-ins exactly",
    actual: {
      factions: Object.keys(empty.factions.FACTIONS).length === Object.keys(FACTIONS.FACTIONS).length,
      archetypesKept: empty.factions.FACTION_ARCHETYPES === FACTIONS.FACTION_ARCHETYPES,
      gates: Object.keys(empty.sceneGates.gates).length === Object.keys(SCENE_GATES.gates).length,
      districts: Object.keys(empty.districts).length === Object.keys(DISTRICTS).length,
    },
    expected: { factions: true, archetypesKept: true, gates: true, districts: true },
  });

  checks.push({
    name: "faction keys — renames applied, retired keys dropped, deduped",
    actual: normalizeFactionList(["scavengers", "scavvers", "wraiths", "the_andersons", "maelstrom"]),
    expected: ["scavvers", "andersons", "maelstrom"],
  });

  // Migration 003: a world's old saved factions map.
  const prints = { a: [fingerprint(seed.a)], b: [fingerprint(seed.b)], gone: ["deadbeef"] };
  const saved = {
    a: { ...seed.a },                                                      // untouched → dropped
    b: { ...seed.b, disguiseDifficulty: 5, rivals: ["a", "scavengers"] }, // GM edit (+ an old bad key)
    gone: { label: "Retired" },                                            // a built-in since retired → dropped
    crew: { label: "My Crew", rivals: ["wraiths"] },                       // GM homebrew
  };
  const seedNow = { ...seed, c: { label: "C (new built-in)" } };
  const { overlay, report } = convertSavedMap("factions", saved, seedNow, prints);
  checks.push({
    name: "migration 003 — untouched built-ins drop, GM edits keep their diff, homebrew survives, retired drop",
    actual: { overlay, kept: report.kept, homebrew: report.homebrew, hidden: report.hidden },
    expected: {
      overlay: { b: { disguiseDifficulty: 5, rivals: ["a", "scavvers"] }, crew: { label: "My Crew", rivals: [], homebrew: true } },
      kept: ["b"], homebrew: ["crew"], hidden: [],
    },
  });
  const { overlay: hid } = convertSavedMap("factions", { a: seed.a }, seed, prints);
  checks.push({
    name: "migration 003 — a built-in deleted from the saved map stays hidden",
    actual: hid,
    expected: { b: null },
  });

  // Every built-in, unchanged since release, converts to nothing (the real fingerprints).
  const head = convertSavedMap("factions", FACTIONS.FACTIONS, FACTIONS.FACTIONS, LEGACY_SEED_PRINTS.factions);
  checks.push({
    name: "migration 003 — fingerprints exist for every released registry",
    actual: Object.fromEntries(Object.entries(LEGACY_SEED_PRINTS).map(([k, v]) => [k, Object.keys(v).length > 0])),
    expected: { factions: true, districts: true, gates: true, brands: true },
  });
  checks.push({
    name: "migration 003 — homebrew detection never fires on a built-in key",
    actual: head.report.homebrew,
    expected: [],
  });

  return checks;
}
