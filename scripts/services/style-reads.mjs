/**
 * style-reads.mjs — the engine pipeline orchestrator (the spine, guide §29.1).
 *
 * One place that runs an actor through the §29.1 stages in order and returns the
 * bundle of explainable reads every app renders. The engine modules stay pure; this
 * service wires them together with the live config (engine-config) and the actor's
 * CPR documents (via cpr-adapter). Keeping the order here — rather than letting each
 * app assemble its own — is the rule that stops features computing reads their own way.
 *
 * Scope (M3 self-view): the reads that need only the actor (+ an optional room for the
 * heat outlier). The observer lens, disguise-vs-faction, and district fit need extra
 * context and ride the GM/observed views (later M3/M7).
 *
 * Spec: SC-Module-Architecture-Guide.md §29.1, §4.1
 */

import * as cpr from "../data/cpr-adapter.mjs";
import { collect } from "../engine/collect.mjs";
import { analyzeCyberware } from "../engine/cyberware.mjs";
import { fullRating, cohesion } from "../engine/profile.mjs";
import { dripRating } from "../engine/ratings.mjs";
import { heatIndex, ammoHeat, woundInjuryHeat } from "../engine/heat.mjs";
import { dangerScore } from "../engine/danger.mjs";
import { detectAllArchetypes, detectChromeProfile } from "../engine/archetypes.mjs";
import { deriveSceneToken, aggregateScene } from "../engine/scene.mjs";
import { collectScMods } from "../engine/cascade.mjs";
import { applyReadOverrides } from "../engine/overrides.mjs";
import { getOverrides } from "../data/flags.mjs";
import { vibeProfile } from "../engine/vibes.mjs";
import { resolveVisibility } from "../engine/visibility.mjs";
import { dressRegister } from "../engine/formality.mjs";
import { colorCoordination, factionColorwayReads, applyColorwayToScMods } from "../engine/colors.mjs";
import { getTunables } from "../config/tunables.mjs";
import { getEngineConfig } from "./engine-config.mjs";
import { actorKey, sameActor } from "./scene-actors.mjs";
import { spotDv, threat, recognised, dripClass, concealment } from "../engine/red-reads.mjs";
import { collectWornBrands } from "../engine/recognition.mjs";
import { affiliationRead } from "../engine/affiliation.mjs";
import { detectTypes } from "../engine/types.mjs";
import { getStyleData } from "../data/flags.mjs";
import { MODULE_ID, SETTINGS } from "../constants.mjs";
import { matchSoftUniform } from "../engine/uniforms.mjs";
import { getUniforms, uniformForGroup } from "./uniforms.mjs";
import { outfitAutoVibe, mergeVibe, guessRegister, leadingTones } from "../engine/auto-tone.mjs";
import { guessScSlot } from "../engine/slot-defaults.mjs";
import { TELLING_GARMENTS } from "../config/telling-garments.mjs";

/** Worn clothing as the tone guesser needs it. */
function tonePieces(itemList) {
  return itemList
    .filter((i) => cpr.isType(i, cpr.ITEM_TYPE.CLOTHING) && cpr.isEquipped(i))
    .map((i) => {
      const sd = getStyleData(i) ?? {};
      return {
        id: i.id, name: i.name ?? "", description: cpr.getDescriptionText(i) ?? "", cprStyle: cpr.getClothingStyle(i),
        scSlot: guessScSlot({ name: i.name ?? "", cprType: cpr.getClothingSlot(i), authored: sd.scSlot }),
        condition: sd.condition ?? null, authored: sd,
      };
    });
}

/** The register guesser dressRegister uses: the piece's guess, or no opinion. */
function registerGuesser(T) {
  if (T?.auto === false) return null;
  return (item, sd) => {
    const slot = guessScSlot({ name: item.name ?? "", cprType: cpr.getClothingSlot(item), authored: sd.scSlot });
    const g = guessRegister({ name: item.name ?? "", cprStyle: cpr.getClothingStyle(item), scSlot: slot }, T);
    return { register: g?.register ?? null, why: g?.why ?? "", slot };
  };
}

/** Actor → aggregated sc-key / styleData read-modifiers (dual-read, cascade applied). */
function actorScMods(actor, config, items, tunables = getTunables(), factors = undefined) {
  return collectScMods(
    { items, actorEffects: cpr.getActorEffects(actor) },
    config.factions ?? {},
    tunables.cascade ?? {},
    config.brands ?? {},
    tunables.brand ?? {},
    { factors }
  );
}

/**
 * Run one actor through the self-view pipeline.
 * @param {object} actor CPR actor document
 * @param {object} [opts]
 * @param {object[]} [opts.sceneActors] actors present in the room (for the heat outlier);
 *   defaults to just this actor (solo baseline — outlier 0).
 * @param {object} [opts.config] pre-fetched engine config (defaults to getEngineConfig()).
 * @param {object[]} [opts.items] hypothetical-set override (Wardrobe stage preview, §7.3):
 *   the FULL item list to evaluate instead of the actor's real one. Zero writes.
 * @param {"self"|"observed"} [opts.view] §29.2 two-mode switch (M9.1). "self"
 *   (default) scales styleData/sc.* contributions by readPriority only (full
 *   set); "observed" also applies physical visibility — covered items stop
 *   reading (§27.3), including the CPR-native genre counts + perceived cost
 *   (M9.3: collect factors). The perception LENS (tier gating, recognition,
 *   disguise-vs-observer) stays out of this pipeline — services/observers.mjs
 *   applies it on top, per §29.1 Stage 6.
 * @returns {object} { actor, collected, cyberwareData, styleRating, cohesion, dripRating,
 *   scene, heat, danger, archetypes, chromeProfile, scMods, vibes, visibility,
 *   view, woundInjuryHeat }
 */
/** The world's read model: "affiliation" (default) or "classic". */
export function readModel() {
  // Outside Foundry (the node parity gate) there is no world setting: the classic read, which the gate checks.
  if (!globalThis.game?.settings) return "classic";
  try { return globalThis.game.settings.get(MODULE_ID, SETTINGS.READ_MODEL) ?? "affiliation"; } catch { return "affiliation"; }
}

/** The visible worn pieces as the affiliation read needs them (name and text, garment, style, colours, brand, tags). */
function visiblePieces(itemList, factors) {
  return itemList
    .filter((i) => (cpr.isEquipped(i) || cpr.getEquipState(i) === "installed") && (factors?.[i.id] ?? 1) > 0)
    .filter((i) => cpr.isType(i, cpr.ITEM_TYPE.CLOTHING) || getStyleData(i))
    .map((i) => {
      const sd = getStyleData(i) ?? {};
      return {
        id: i.id, name: i.name ?? "", text: cpr.getDescriptionText(i) ?? "", garment: sd.scSlot ?? null,
        style: cpr.getClothingStyle(i) ?? sd.style ?? null, colors: [sd.colors?.primary, sd.colors?.accent].filter(Boolean),
        brand: sd.brand ?? null, factions: sd.faction ?? {}, condition: sd.condition ?? null, fit: sd.fit ?? null,
      };
    });
}

export function computeActorReads(actor, { sceneActors, config = getEngineConfig(), items, view = "self" } = {}) {
  const roleProfiles = config.factions?.ROLE_PROFILES ?? null;
  const archetypeDefs = config.factions?.FACTION_ARCHETYPES ?? {};
  const itemList = items ?? cpr.getItems(actor);
  const tunables = getTunables();

  // Stage 1–2 — collect + physical visibility (§29.1; M9.1: visibility.mjs).
  const visibility = resolveVisibility({ items: itemList }, tunables.slots ?? {});
  const factorView = view === "observed" ? "observed" : "self";
  const factors = Object.fromEntries(
    Object.entries(visibility.factors).map(([id, f]) => [id, f[factorView]])
  );

  const collected = collect(actor, {
    items: itemList,
    // Observed: covered clothing stops feeding genre counts/perceived cost
    // (§27.3, M9.3). Self passes nothing — legacy output stays byte-identical.
    factors: view === "observed" ? factors : undefined,
  });
  const cyberwareData = analyzeCyberware(actor, config.cyberware, { items: itemList });
  const roleData = collected.roleData;

  // Color math (§9.2, M9.1) — coordination adjusts Wardrobe & Style (so every
  // downstream consumer sees it); faction colorways merge into scMods.factions
  // as soft affiliation. No authored colors → both are no-ops.
  const colors = colorCoordination({ items: itemList, factors }, tunables.color ?? {});
  const colorway = factionColorwayReads({ items: itemList, factors }, config.factions ?? {}, tunables.color ?? {});
  const socialStats = colors.wsDelta
    ? { ...collected.socialStats, wardrobeAndStyle: Math.max(0, collected.socialStats.wardrobeAndStyle + colors.wsDelta) }
    : collected.socialStats;

  const scMods = applyColorwayToScMods(
    actorScMods(actor, config, itemList, tunables, factors),
    colorway
  );
  const criticalInjuries = itemList.filter((i) => i.type === cpr.ITEM_TYPE.CRITICAL_INJURY);

  // Stage 3–4 — characterization.
  const styleRating = fullRating({
    collected, cyberwareData, socialStats, roleData,
    formula: config.ratings.RATING_FORMULA, roleProfiles, tiers: config.ratings.TIERS,
  });
  const coh = cohesion(collected, socialStats);
  // Vibe profile (§22.3, M9.1) — parallel, additive tone pass over the aggregated vibe map (items + brand
  // identities), plus guessed tones for pieces that don't set their own (2026-11-12, engine/auto-tone.mjs).
  const toneT = tunables.tone ?? {};
  const pc = cyberwareData?.profileCounts ?? {};
  const autoVibe = toneT.auto === false
    ? { vibe: {}, sources: [] }
    : outfitAutoVibe(tonePieces(itemList), factors, { shown: (pc.visible_chrome ?? 0) + (pc.combat_chrome ?? 0), borg: pc.borgware ?? 0 }, toneT);
  const vibes = {
    ...vibeProfile({ vibe: mergeVibe(scMods.vibe ?? {}, autoVibe.vibe) }, tunables.vibe ?? {}),
    guessed: autoVibe.sources,
  };
  vibes.leading = leadingTones(vibes);

  // Dress register (§28, M9.1) — same read factors, so a covered gown doesn't set the observed register. Pieces
  // without an authored register get a guess (2026-11-12). Consumed by scene gates, the type read, district fit
  // and disguise.
  const formality = dressRegister({ items: itemList, factors, guess: registerGuesser(toneT), guessTunables: toneT }, tunables.formality ?? {});

  // A4: the new type read (named parts, telling garments, reasons) with the new read model; classic otherwise.
  const shownPieces = visiblePieces(itemList, factors);
  const archetypes = readModel() === "affiliation"
    ? detectTypes({ collected, cyberwareData, archetypes: archetypeDefs, pieces: shownPieces, socialStats, roleData, roleProfiles, scMods: scMods.hasModifiers ? scMods : null, register: formality.counted ? formality.value : null, telling: { ...TELLING_GARMENTS, ...(tunables.types?.telling ?? {}) }, tunables })
    : detectAllArchetypes({
      collected, cyberwareData, archetypes: archetypeDefs, socialStats, roleData, roleProfiles,
      scMods: scMods.hasModifiers ? scMods : null,
    });
  const chromeProfile = detectChromeProfile(cyberwareData, archetypeDefs);

  // Stage 4b — affiliation (archetype rework A3): whose are you, on evidence. Always computed (the Wardrobe shows it);
  // `active` says whether doors, tension and the rest use it (the "How factions are read" setting).
  const affiliation = (() => {
    const factionsAll = config.factions?.FACTIONS ?? {};
    const counts = cyberwareData?.profileCounts ?? {};
    let uniforms = [];
    try { uniforms = getUniforms() ?? []; } catch { uniforms = []; } // no world settings in node checks
    const uniformGrades = {};
    for (const [key, f] of Object.entries(factionsAll)) {
      const u = (f.signature?.uniform && uniforms.find((x) => x.id === f.signature.uniform)) || uniformForGroup(uniforms, key);
      if (!u?.soft) continue;
      const m = matchSoftUniform({ collected, cyberwareData, scMods, signature: u.soft, tunables });
      if (m?.grade && m.grade !== "none") uniformGrades[key] = m.grade;
    }
    const r = affiliationRead({
      pieces: shownPieces, chromeShown: Object.keys(counts).filter((k) => counts[k] > 0), uniformGrades,
      types: archetypes, factions: factionsAll, archetypeDefs, knowing: true, colorTunables: tunables.color ?? {}, tones: vibes.leading,
    }, tunables);
    return { ...r, active: readModel() === "affiliation" };
  })();

  // Scene (room) — only needed for heat's style-outlier term.
  // The reader is always part of their own room: a character with no token here would otherwise score 0 (false outlier).
  // Identity is the UUID, so each unlinked mook token is its own person (services/scene-actors.mjs).
  const room = [actor, ...(sceneActors ?? []).filter((a) => a && !sameActor(a, actor))];
  const tokens = room.map((a) => {
    const self = a === actor;
    return deriveSceneToken({
      id: actorKey(a), name: a.name, actorId: actorKey(a),
      collected: self ? collected : collect(a),
      cyberwareData: self ? cyberwareData : analyzeCyberware(a, config.cyberware),
    });
  });
  const scene = aggregateScene({ tokens, currentActorId: actorKey(actor) });

  // Stage 5 — consequences (self-view subset: heat + danger).
  const aHeat = ammoHeat(collected.threatAmmo);
  const drawnWeapons = collected.weapons.equipped.filter((w) => w.state === "drawn").length;
  // Heat variant of scMods: wound/injury heat folds into .heat (macro §12406–12423).
  // Archetypes & co. keep the BASE scMods — the fold is heat-only.
  const wiHeat = woundInjuryHeat({
    hp: cpr.getHP(actor),
    criticalInjuryNames: criticalInjuries.map((ci) => ci.name),
    terrifyingNames: tunables.danger.injury.terrifyingNames,
    tunables,
  });
  const heatScMods = wiHeat.value > 0 ? { ...scMods, heat: (scMods.heat || 0) + wiHeat.value } : scMods;
  const heat = heatIndex({
    // Like for like (macro §12336): your scene score vs the room average, both worn-clothing cost.
    // Was styleRating.total (a rating) against an eb average, which read a lone character as a style outlier.
    styleScore: scene.yourStyleScore, sceneAvg: scene.averageStyleScore,
    weaponsEquipped: collected.weapons.equipped.length, chromePercent: cyberwareData.chromePercent,
    armorEquipped: collected.armor.equipped.length, socialStats, roleData, roleProfiles,
    scMods: heatScMods.hasModifiers || heatScMods.heat ? heatScMods : null,
    ammoHeat: aHeat, drawnWeapons,
  });
  const danger = dangerScore({
    actorSystem: actor.system, criticalInjuries, weaponsData: collected.weapons.equipped,
    armorCount: collected.armor.equipped.length, cyberwareData, socialStats, roleData, roleProfiles,
    ammoHeat: aHeat,
  });

  // §14.3 GM overrides (M9.3c) — pinned reads ride the spine ONCE, here, so
  // every surface (apps, scans, gates, the Garden) agrees on the manual hand.
  // Disguise/brandTier pins have no number to rewrite; surfaces read
  // `overrides` directly (observer lens, GM disguise detector).
  const overrides = getOverrides(actor);
  const pinned = applyReadOverrides({ archetypes, heat }, overrides, { archetypeDefs, tunables });

  // R1 — the RED-rules readouts that need no outside context (fit and the disguise roll do: services/red-context).
  const eff = collected.effectiveStats ?? {};
  const brandedIds = new Set(collectWornBrands({ items: itemList }).filter((b) => !b.isChrome).map((b) => b.itemId));
  for (const i of itemList) {
    if (i.type === cpr.ITEM_TYPE.CLOTHING && cpr.getBrandName(i) && cpr.getEquipState(i) === cpr.EQUIP.EQUIPPED) brandedIds.add(i.id);
  }
  const red = {
    spot: spotDv(pinned.heat, tunables),
    threat: threat(danger, { cool: socialStats.cool, reputation: socialStats.reputation }, tunables),
    recognised: recognised(socialStats.reputation, tunables),
    drip: dripClass(collected.equippedClothing ?? [], brandedIds.size, tunables),
    conceal: concealment({
      concealed: [...(collected.weapons?.concealed ?? []), ...(collected.armor?.concealed ?? [])],
      worn: visibility.items ?? [],
      carrier: { int: eff.int, concealReveal: eff.concealReveal },
    }, tunables),
  };

  return {
    actor,
    // The item set this read was built from (staged/hypothetical or committed). Downstream lenses
    // (observer brands, quick reads) must use THIS, not the actor's committed items.
    items: itemList,
    collected,
    cyberwareData,
    styleRating,
    cohesion: coh,
    dripRating: dripRating(collected.totalCost),
    scene,
    heat: pinned.heat,
    danger,
    archetypes: pinned.archetypes,
    affiliation,
    overrides,
    chromeProfile,
    scMods,
    vibes,
    formality,
    colors,
    colorway,
    visibility,
    view,
    woundInjuryHeat: wiHeat,
    red,
  };
}

const DEFAULT_TOP_ARCH = { key: "unknown", label: "Unknown", confidence: 0 };

/**
 * Build per-token reads for the GM dashboard (readouts, scene gate, disguise, tension).
 * One pass through the pipeline per actor; the room is the whole set (heat outlier).
 * @param {object[]} actors
 * @param {object} [config]
 * @returns {object[]} tokenData records
 */
export function computeSceneTokens(actors, config = getEngineConfig()) {
  const list = (actors || []).filter(Boolean);
  return list.map((actor) => tokenDataFromReads(actor, computeActorReads(actor, { sceneActors: list, config })));
}

/** One actor's reads → the GM-dashboard / scene-gate token record (also used by the R1 fit check). */
export function tokenDataFromReads(actor, r) {
    const cw = r.cyberwareData;
    const topArch = r.archetypes[0] || { ...DEFAULT_TOP_ARCH };
    return {
      actorId: actor.id,
      actorKey: actorKey(actor), // UUID — resolve with scene-actors resolveActorKey (unlinked tokens)
      name: actor.name,
      img: actor.img,
      isPC: !!actor.hasPlayerOwner,
      styleScore: r.styleRating.total,
      tier: r.styleRating.tier,
      styles: r.collected.styles,
      weapons: { visible: r.collected.weapons.equipped, concealed: r.collected.weapons.concealed },
      visibleChromeCount: (cw.visible_chrome?.length || 0) + (cw.borgware?.length || 0),
      archetypes: r.archetypes,
      affiliation: r.affiliation,
      topArch,
      socialStats: r.collected.socialStats,
      roleData: r.collected.roleData,
      collected: r.collected,
      cyberwareData: cw,
      heat: r.heat,
      danger: r.danger,
      cohesion: r.cohesion,
      drip: r.dripRating,
      scMods: r.scMods,
      vibes: r.vibes,
      formality: r.formality,
      overrides: r.overrides, // §14.3 — surfaces consume disguise/brandTier pins
      red: r.red, // R1 — spot DV, threat, recognised, drip class, concealment
    };
}

/**
 * Build one `analyzeCrew` member input from an actor (reuses the pipeline). Maps a
 * party of actors to crew-member records for engine/crew.mjs.
 * @param {object} actor
 * @param {object} [config] pre-fetched engine config (share across the party)
 * @returns crew-member input (collected + cyberwareData + styleRating/cohesion/archetypes + actorSystem/criticalInjuries)
 */
export function buildCrewMemberInput(actor, config = getEngineConfig()) {
  const r = computeActorReads(actor, { config });
  return {
    name: actor.name,
    img: actor.img,
    tokenId: null,
    collected: r.collected,
    cyberwareData: r.cyberwareData,
    styleRating: r.styleRating,
    cohesion: r.cohesion,
    archetypes: r.archetypes,
    actorSystem: actor.system,
    criticalInjuries: cpr.getItemsOfType(actor, cpr.ITEM_TYPE.CRITICAL_INJURY),
  };
}
