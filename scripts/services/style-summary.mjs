/**
 * services/style-summary.mjs — getStyleSummary + the styleSummaryChanged hook (R2, 2026-11-11).
 *
 *   api.getStyleSummary(actor, { observer, district, gate, disguiseAs, view })
 *
 * Returns ~1 KB of plain data (engine/summary.mjs). Defaults: the observed view (what actually shows), the
 * street as observer, and the active scene's district/venue tags. Cached per actor revision: live-refresh bumps
 * an actor's revision when something that matters changes (services/refresh-filter.mjs), and the room/config
 * revision when tokens, settings or custom content change. A repeat call with nothing changed is a Map lookup.
 *
 * The hook fires only when someone listens (Hooks.on("styleSummaryChanged", …)), debounced per actor, with the
 * list of changed fields; nothing is computed for it otherwise.
 */

import { MODULE_ID, SLOT_LABELS } from "../constants.mjs";
import { evaluateGate } from "../engine/scene-gate.mjs";
import { tokenDataFromReads } from "./style-reads.mjs";
import { VERDICTS, WEAR_MODE_TOGGLE } from "../constants.mjs";
import { getStyleData } from "../data/flags.mjs";
import { buildStyleSummary, summaryChanges, sceneContext } from "../engine/summary.mjs";
import { computeActorReads } from "./style-reads.mjs";
import { computeFit, computeDisguiseRoll } from "./red-context.mjs";
import { resolveObserver, applyObserverLens } from "./observers.mjs";
import { sceneActors, actorKey, resolveActorKey } from "./scene-actors.mjs";
import { getEngineConfig } from "./engine-config.mjs";
import { activeSceneStyle } from "../data/flags.mjs";
import { API_HOOKS, fireApiHook } from "../api-hooks.mjs";
import * as cpr from "../data/cpr-adapter.mjs";

// ── revisions + cache ───────────────────────────────────────────────────────

const actorRev = new Map(); // actorKey → n
let worldRev = 0;           // room, settings, custom content, scene tags
const cache = new Map();    // cacheKey → { rev, summary }
const CACHE_MAX = 200;

/** Something that matters changed on this actor. */
export function bumpActor(actor) {
  const key = actorKey(actor);
  if (!key) return;
  actorRev.set(key, (actorRev.get(key) ?? 0) + 1);
  // Base actors and their unlinked tokens share an id: bump the id too so either lookup misses the cache.
  if (actor?.id && actor.id !== key) actorRev.set(actor.id, (actorRev.get(actor.id) ?? 0) + 1);
}
/** The room or the world config changed: every summary is stale. */
export function bumpWorld() { worldRev++; }

const revOf = (actor) => `${worldRev}:${actorRev.get(actorKey(actor)) ?? 0}:${actorRev.get(actor?.id) ?? 0}`;

/** Resolve the context the summary is read in (explicit options win over the scene's tags). */
function resolveContext(opts, config) {
  let tags = {};
  try { tags = activeSceneStyle(); } catch { tags = {}; }
  const districtKey = opts.district === undefined ? tags.district ?? null : opts.district;
  const gateKey = opts.gate === undefined ? tags.gate ?? null : opts.gate;
  return sceneContext({ districtKey, gateKey }, config);
}

/**
 * The style summary for an actor.
 * @param {object} actor
 * @param {object} [opts]
 * @param {string} [opts.observer]   "street" (default) | "faction:<key>" | "token:<actorKey>"
 * @param {string|null} [opts.district] district key; undefined = the active scene's tag; null = none
 * @param {string|null} [opts.gate]     venue (scene gate) key; same defaults
 * @param {string} [opts.disguiseAs] faction key being impersonated
 * @param {"observed"|"self"} [opts.view]
 */
export function getStyleSummary(actor, opts = {}) {
  if (!actor || !cpr.isPersonActor(actor)) return null;
  const config = getEngineConfig();
  const observerSel = opts.observer ?? "street";
  const view = opts.view === "self" ? "self" : "observed";
  const context = resolveContext(opts, config);
  const cacheKey = JSON.stringify([actorKey(actor), observerSel, view, context.districtKey, context.gateKey, opts.disguiseAs ?? null]);
  const rev = revOf(actor);
  const hit = cache.get(cacheKey);
  if (hit && hit.rev === rev) return hit.summary;

  const room = sceneActors({ self: actor });
  const reads = computeActorReads(actor, { sceneActors: room, config, view });
  const observer = resolveObserver(observerSel, config, { actors: room });
  const lens = view === "observed" ? applyObserverLens({ reads, observer, config }) : null;
  const fit = computeFit(reads, { districtKey: context.districtKey, gateKey: context.gateKey, observer, config });
  const observerActor = observer.kind === "token" ? resolveActorKey(observer.actorId) ?? room.find((a) => actorKey(a) === observer.actorId) : null;
  const disguise = opts.disguiseAs ? computeDisguiseRoll(reads, { factionKey: opts.disguiseAs, observerActor, config }) : null;

  // v2: the door at the venue, and the worn pieces.
  let door = null;
  const gate = context.gateKey ? config.sceneGates?.gates?.[context.gateKey] : null;
  if (gate) {
    try {
      const v = evaluateGate({ tokenData: tokenDataFromReads(actor, reads), criteria: gate.criteria ?? {}, factions: config.factions?.FACTIONS ?? {} });
      const word = { green: VERDICTS.letIn, yellow: VERDICTS.flagged, red: VERDICTS.turnedAway }[v.status];
      door = { status: v.status, word: word?.word ?? word ?? v.status, venue: gate.name ?? context.gateKey, checks: (v.checks ?? v.issues ?? []).map((c) => ({ severity: c.severity, type: c.type, msg: c.msg })) };
    } catch (e) { console.warn(`${MODULE_ID} | door read failed:`, e); }
  }
  const vis = new Map((reads.visibility?.items ?? []).map((v) => [v.id, v]));
  const pieces = (reads.items ?? []).filter((i) => i.type === cpr.ITEM_TYPE.CLOTHING && cpr.getEquipState(i) === cpr.EQUIP.EQUIPPED).map((i) => {
    const v = vis.get(i.id) ?? {};
    const sd = getStyleData(i) ?? {};
    const shows = v.visibility ?? 1;
    return {
      id: i.id, uuid: i.uuid ?? null, name: i.name, img: i.img ?? null, slot: v.scSlot ?? sd.scSlot ?? null, regions: v.regions ?? [], layer: v.layer ?? 0,
      shows: shows >= 0.99 ? "shows" : shows > 0 ? "partly" : "covered",
      wearMode: v.wearMode && v.wearMode !== "none" ? v.wearMode : null,
      nextWear: v.wearMode && WEAR_MODE_TOGGLE[v.wearMode] ? WEAR_MODE_TOGGLE[v.wearMode] : null,
      coverage: v.coverage ?? null, condition: sd.condition ?? null, brand: sd.brand ?? cpr.getBrandName(i) ?? null,
      formality: Number.isFinite(sd.formality) ? sd.formality : null, vibe: sd.vibe ?? null,
    };
  });

  const summary = buildStyleSummary({
    reads, lens, observer, fit, disguise, context, door, pieces,
    archetypeDefs: config.factions?.FACTION_ARCHETYPES ?? {},
    slots: SLOT_LABELS,
  });
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(cacheKey, { rev, summary });
  return summary;
}

// ── the change hook ─────────────────────────────────────────────────────────

const lastFired = new Map(); // actorKey → summary
const timers = new Map();
const HOOK_DEBOUNCE_MS = 250;

const someoneListens = () => (globalThis.Hooks?.events?.[API_HOOKS.SUMMARY_CHANGED]?.length ?? 0) > 0;

/** Queue a styleSummaryChanged check for an actor (no-op unless a subscriber exists). */
export function queueSummaryHook(actor) {
  if (!someoneListens() || !actor || !cpr.isPersonActor(actor)) return;
  const key = actorKey(actor);
  clearTimeout(timers.get(key));
  timers.set(key, setTimeout(() => {
    timers.delete(key);
    try {
      const summary = getStyleSummary(actor);
      if (!summary) return;
      const changed = summaryChanges(lastFired.get(key), summary);
      if (!changed.length) return;
      lastFired.set(key, summary);
      fireApiHook(API_HOOKS.SUMMARY_CHANGED, { actorId: actor.id, actorUuid: actor.uuid ?? null, observer: "street", summary, changed });
    } catch (e) {
      console.error(`${MODULE_ID} | summary hook failed:`, e);
    }
  }, HOOK_DEBOUNCE_MS));
}

/** Queue the hook for everyone on the scene (the room changed). */
export function queueSummaryHookForScene() {
  if (!someoneListens()) return;
  for (const a of sceneActors()) queueSummaryHook(a);
}
