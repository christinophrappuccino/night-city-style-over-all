/**
 * checks/scene-actors.mjs — R0 fixes (2026-11-11).
 *
 *  1. uniqueSceneActors — only CPR people (character, mook) join the room; hidden tokens are out; a linked
 *     actor with two tokens is one person; each unlinked token (own UUID) is its own person; self always first.
 *  2. observer options key token observers by UUID, so two unlinked gangers are two choices.
 *  3. The observer lens reads the item set the read was built from (Wardrobe staging), not the committed items.
 */

import { uniqueSceneActors, actorKey, sameActor, domKey } from "../../../scripts/services/scene-actors.mjs";
import { observerOptions, applyObserverLens, resolveObserver } from "../../../scripts/services/observers.mjs";
import { TUNABLES_DEFAULTS } from "../../../scripts/config/tunables.mjs";
import FACTIONS_CONFIG from "../../../scripts/config/factions.mjs";
import BRANDS_CONFIG from "../../../scripts/config/brands.mjs";

const MODULE_ID = "night-city-style-over-all";

const T = TUNABLES_DEFAULTS;

export default function sceneActorChecks() {
  const checks = [];

  const pc = { id: "pc1", uuid: "Actor.pc1", name: "Byte", type: "character" };
  const base = { id: "mk1", uuid: "Actor.mk1", name: "Ganger", type: "mook" };
  const ganger1 = { id: "mk1", uuid: "Scene.s.Token.t1.Actor.mk1", name: "Ganger", type: "mook" };
  const ganger2 = { id: "mk1", uuid: "Scene.s.Token.t2.Actor.mk1", name: "Ganger", type: "mook" };
  const crate = { id: "c1", uuid: "Actor.c1", name: "Crate", type: "container" };
  const ice = { id: "b1", uuid: "Actor.b1", name: "Hellhound", type: "blackIce" };
  const lurker = { id: "h1", uuid: "Actor.h1", name: "Lurker", type: "character" };
  const tok = (actor, hidden = false) => ({ actor, document: { hidden } });

  const tokens = [tok(pc), tok(pc), tok(ganger1), tok(ganger2), tok(crate), tok(ice), tok(lurker, true), { actor: null }];
  checks.push({
    name: "sceneActors — people only, no hidden, linked PC once, each unlinked token apart",
    actual: uniqueSceneActors(tokens).map((a) => a.uuid),
    expected: ["Actor.pc1", "Scene.s.Token.t1.Actor.mk1", "Scene.s.Token.t2.Actor.mk1"],
  });
  checks.push({
    name: "sceneActors — self first even without a token; GM can opt into hidden tokens",
    actual: {
      self: uniqueSceneActors([tok(ganger1)], { self: pc }).map((a) => a.name),
      hidden: uniqueSceneActors([tok(lurker, true)], { includeHidden: true }).length,
    },
    expected: { self: ["Byte", "Ganger"], hidden: 1 },
  });
  checks.push({
    name: "sceneActors — identity: UUID first, id for mocks; DOM-safe key",
    actual: {
      sameTokenVsBase: sameActor(ganger1, base),
      sameMock: sameActor({ id: "x" }, { id: "x" }),
      key: actorKey({ id: "x" }),
      dom: domKey(ganger1),
    },
    expected: { sameTokenVsBase: false, sameMock: true, key: "x", dom: "Scene-s-Token-t1-Actor-mk1" },
  });

  const config = { factions: FACTIONS_CONFIG, brands: BRANDS_CONFIG };
  checks.push({
    name: "observer.options — two unlinked gangers are two observers; self excluded by key",
    actual: observerOptions(config, { actors: [pc, ganger1, ganger2], selfId: actorKey(pc) })
      .filter((o) => o.value.startsWith("token:")).map((o) => o.value),
    expected: ["token:Scene.s.Token.t1.Actor.mk1", "token:Scene.s.Token.t2.Actor.mk1"],
  });

  // 3 — staged items reach the lens. The committed actor wears nothing; the staged set wears a branded jacket.
  const brandKey = Object.keys(config.brands.BRANDS ?? {})[0];
  const jacket = {
    id: "stg-jacket", name: "Staged Jacket", type: "clothing", effects: [],
    system: { equipped: "equipped", type: "jacket" },
    flags: { [MODULE_ID]: { styleData: { brand: brandKey } } },
  };
  const reads = (items) => ({
    actor: { items: [] }, items,
    collected: { socialStats: { cool: 0 }, styles: {} },
    cyberwareData: { hidden_chrome: [], bioware: [] },
    visibility: { value: {} }, scMods: {}, archetypes: [{ key: "solo", label: "Solo" }],
  });
  const street = resolveObserver("street", config, {}, T);
  checks.push({
    name: "observer.lens — reads the STAGED item set (Wardrobe 'as they see it'), not the committed items",
    actual: {
      staged: applyObserverLens({ reads: reads([jacket]), observer: street, config, tunables: T }).brands.value.length,
      committed: applyObserverLens({ reads: reads(undefined), observer: street, config, tunables: T }).brands.value.length,
      hasBrand: !!brandKey,
    },
    expected: { staged: 1, committed: 0, hasBrand: true },
  });

  return checks;
}
