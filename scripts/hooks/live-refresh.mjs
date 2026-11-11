/**
 * hooks/live-refresh.mjs — the live layer's heartbeat (M7.1, guide §6 M7).
 *
 * Equip something on the CPR sheet and every open Style window updates: item
 * create/update/delete, actor updates, and Active Effect changes re-render the
 * affected Wardrobe/StyleChecker windows (actor-matched) and the GM Dashboard /
 * Shop browser (scene/wealth-wide). Renders are debounced per window so a batched
 * `updateEmbeddedDocuments` (Wardrobe commit, quick-dress) repaints once, not once
 * per document.
 *
 * R0 (2026-11-11) performance: actor updates go through services/refresh-filter.mjs, so HP ticks in a
 * fight only repaint when the actor crosses a wound band, and token/ownership/other-module churn never
 * does. The GM Dashboard only repaints for people on the scene. Tokens joining or leaving the scene (or
 * being hidden/revealed) repaint the room-aware windows, since the party and the heat room changed.
 *
 * Instance state survives re-render by design — the Wardrobe's staged set, closet
 * search, and the dashboard's tab/selections are instance fields, so a live
 * refresh never stomps what the user is doing.
 *
 * Gated on the LIVE_REFRESH world setting (registered since M1). Integration
 * layer: this file may import apps; nothing imports it but main.mjs.
 */

import { MODULE_ID, SETTINGS } from "../constants.mjs";
import * as cpr from "../data/cpr-adapter.mjs";
import { getTunables } from "../config/tunables.mjs";
import { classifyActorChange, woundBand } from "../services/refresh-filter.mjs";
import { actorKey, sceneActors } from "../services/scene-actors.mjs";
import { bumpActor, bumpWorld, queueSummaryHook, queueSummaryHookForScene } from "../services/style-summary.mjs";
import { WardrobeApp } from "../apps/wardrobe-app.mjs";
import { StyleCheckerApp } from "../apps/style-checker-app.mjs";
import { GMDashboardApp } from "../apps/gm-dashboard-app.mjs";
import { ShopApp } from "../apps/shop-app.mjs";
import { openWindows, appKey } from "../compat.mjs";

const RENDER_DEBOUNCE_MS = 150;
const pending = new Map(); // appId → timeout

function queueRender(app) {
  const key = appKey(app); // V1 appId / V2 id
  clearTimeout(pending.get(key));
  pending.set(key, setTimeout(() => {
    pending.delete(key);
    if (app.rendered) app.render(false);
  }, RENDER_DEBOUNCE_MS));
}

function liveRefreshEnabled() {
  try {
    return game.settings.get(MODULE_ID, SETTINGS.LIVE_REFRESH);
  } catch {
    return true;
  }
}

const isReadableActor = (actor) => actor?.documentName === "Actor" && cpr.isPersonActor(actor);

/** Is this actor (or a token of its base actor) on the current scene? */
const onScene = (actor) => sceneActors({ includeHidden: true }).some((a) => a.id === actor.id);

/** Re-render every open Style window the change touches (and invalidate its summary, R2). */
function refreshFor(actor) {
  if (!isReadableActor(actor)) return;
  // R2: the summary cache and change hook follow every relevant change, open windows or not.
  // Someone on the scene changing shifts everyone's heat room, so their change makes the whole room stale.
  if (onScene(actor)) { bumpWorld(); queueSummaryHookForScene(); }
  else { bumpActor(actor); queueSummaryHook(actor); }
  if (!liveRefreshEnabled()) return;
  let scenePresence = null; // computed lazily, once
  for (const app of openWindows()) {
    if (app instanceof WardrobeApp || app instanceof StyleCheckerApp) {
      if (app.actor?.id === actor.id) queueRender(app);
    } else if (app instanceof ShopApp) {
      queueRender(app); // buyer wealth — any actor change matters
    } else if (app instanceof GMDashboardApp) {
      scenePresence ??= onScene(actor);
      if (scenePresence) queueRender(app); // scene readouts only change for people on the scene
    }
  }
}

/** The room changed (a token joined, left, or was hidden/revealed): repaint the room-aware windows. */
function refreshRoom(scene) {
  if (scene && canvas?.scene && scene.id !== canvas.scene.id) return; // not the scene being viewed
  bumpWorld(); // R2: rooms changed, every summary's heat room / observer list may differ
  queueSummaryHookForScene();
  if (!liveRefreshEnabled()) return;
  for (const app of openWindows()) {
    if (app instanceof WardrobeApp || app instanceof StyleCheckerApp || app instanceof GMDashboardApp) queueRender(app);
  }
}

/** Last wound band seen per actor, so an HP-only update repaints only when a band is crossed. */
const lastBand = new Map();

function onUpdateActor(actor, changes) {
  const kind = classifyActorChange(changes);
  if (kind === "none") return;
  if (kind === "hp") {
    const key = actorKey(actor);
    const band = woundBand(cpr.getHP(actor), getTunables());
    if (lastBand.has(key) && lastBand.get(key) === band) return;
    lastBand.set(key, band);
  }
  refreshFor(actor);
}

/** The actor behind an embedded document (item or effect, however nested). */
function owningActor(doc) {
  let p = doc?.parent;
  while (p && p.documentName !== "Actor") p = p.parent;
  return p ?? null;
}

export function registerLiveRefresh() {
  for (const hook of ["createItem", "updateItem", "deleteItem"]) {
    Hooks.on(hook, (item) => refreshFor(owningActor(item)));
  }
  for (const hook of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"]) {
    Hooks.on(hook, (effect) => refreshFor(owningActor(effect)));
  }
  Hooks.on("updateActor", onUpdateActor);
  // The room: tokens joining/leaving/being hidden, and switching scenes.
  Hooks.on("createToken", (token) => refreshRoom(token.parent));
  Hooks.on("deleteToken", (token) => refreshRoom(token.parent));
  Hooks.on("updateToken", (token, changes) => { if ("hidden" in (changes ?? {})) refreshRoom(token.parent); });
  Hooks.on("canvasReady", () => refreshRoom(null));
  // R2: config that changes every read — the module's settings (tunables, custom content, stands-out mode)
  // and a scene's district/venue tags.
  Hooks.on("updateSetting", (setting) => {
    if (String(setting?.key ?? "").startsWith(`${MODULE_ID}.`)) refreshRoom(null);
  });
  Hooks.on("updateScene", (scene, changes) => {
    if (changes?.flags?.[MODULE_ID] !== undefined) refreshRoom(scene);
  });
}
