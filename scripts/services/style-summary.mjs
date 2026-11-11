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

  const summary = buildStyleSummary({
    reads, lens, observer, fit, disguise, context,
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
