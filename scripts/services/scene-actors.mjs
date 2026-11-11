/**
 * services/scene-actors.mjs — who is "in the room".
 *
 * ONE answer for every surface (Style Checker crew/room, Wardrobe room + observer picker, GM Dashboard):
 * the people on the current scene. Only CPR people (character, mook) count, so containers, Black ICE,
 * demons and vehicles never join the party or skew the heat average. Hidden tokens are not in the room yet.
 *
 * Identity is the actor's UUID: a linked actor with two tokens is one person, while each UNLINKED mook token
 * is its own person (its synthetic actor has its own UUID, "Scene.….Token.….Actor.…"), so three gangers from
 * one base actor read as three, and a GM override writes to that token, not the base actor.
 *
 * `uniqueSceneActors` is pure (token-like objects in, actors out) so the node gate can test it.
 */

import * as cpr from "../data/cpr-adapter.mjs";

/** Stable identity for an actor: UUID when Foundry gave it one, else its id (node mocks). */
export const actorKey = (actor) => actor?.uuid ?? actor?.id ?? null;

/** actorKey made safe for a DOM id (one window per person). */
export const domKey = (actor) => String(actorKey(actor) ?? "none").replace(/[^A-Za-z0-9_-]/g, "-");

/** Same person? (UUID-aware; falls back to id.) */
export const sameActor = (a, b) => !!a && !!b && (a === b || actorKey(a) === actorKey(b));

/**
 * People behind a list of tokens, de-duplicated, readable types only.
 * @param {object[]} tokens  Token placeables (or `{actor, document:{hidden}}` mocks)
 * @param {object} [opts]
 * @param {object} [opts.self]           always included (first), even with no token on the scene
 * @param {boolean} [opts.includeHidden] keep GM-hidden tokens (default false)
 * @returns {object[]} actors
 */
export function uniqueSceneActors(tokens, { self = null, includeHidden = false } = {}) {
  const seen = new Map();
  if (self) seen.set(actorKey(self), self);
  for (const t of tokens ?? []) {
    const actor = t?.actor;
    if (!actor || !cpr.isPersonActor(actor)) continue;
    if (!includeHidden && (t.document?.hidden ?? t.hidden)) continue;
    const key = actorKey(actor);
    if (!seen.has(key)) seen.set(key, actor);
  }
  return [...seen.values()];
}

/** The people on the current canvas scene (Foundry runtime). */
export function sceneActors(opts = {}) {
  return uniqueSceneActors(globalThis.canvas?.tokens?.placeables ?? [], opts);
}

/** Resolve an actor from a key made by `actorKey` (UUID or world actor id). */
export function resolveActorKey(key) {
  if (!key) return null;
  if (key.includes(".")) {
    try { return globalThis.fromUuidSync?.(key) ?? null; } catch { return null; }
  }
  return globalThis.game?.actors?.get(key) ?? null;
}
