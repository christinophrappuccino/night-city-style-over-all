/**
 * services/care.mjs — when clothes can be cared for (2026-11-25, the GM: "Maybe we can only wash/tailor/etc in
 * downtime?"). Washing, the tailor and swapping which piece is worn over which (Over / Under) are care. With the world
 * setting "Care only in downtime" on, players can do them only while the care window is open; a skin or the GM opens it
 * when downtime starts (api.setCareWindow(true)) and closes it after. The GM can always care for clothes.
 */

import { MODULE_ID, SETTINGS } from "../constants.mjs";
import { getStyleData, patchStyleData } from "../data/flags.mjs";
import { withSlotDefaults } from "../engine/slot-defaults.mjs";
import { getTunables } from "../config/tunables.mjs";
import * as cpr from "../data/cpr-adapter.mjs";

const get = (key, dflt) => { try { return game.settings.get(MODULE_ID, key); } catch { return dflt; } };

/** Can this user wash, tailor or swap layers right now? */
export function careOpen(user = game.user) {
  if (user?.isGM) return true;
  if (!get(SETTINGS.CARE_IN_DOWNTIME, false)) return true;
  return !!get(SETTINGS.CARE_WINDOW, false);
}

/** Why care is closed, for a tooltip (null when it's open). */
export function careClosedReason(user = game.user) {
  return careOpen(user) ? null : "In downtime: wash it at home or a laundromat, or take it to a tailor.";
}

/**
 * Over / Under: wear piece a over piece b by swapping their layers (styleData.layer). Refused (null) while care is
 * closed unless opts.force. Returns [layerA, layerB] after the swap.
 */
export async function swapLayers(a, b, opts = {}) {
  if (!a || !b || a.id === b.id) return null;
  if (!opts.force && !careOpen()) return null;
  /* the layer each piece is worn on now: its own, or its slot default (most pieces never set one) */
  const layerOf = (i) => Number(withSlotDefaults(getStyleData(i) ?? {}, { name: i.name, cprType: cpr.getClothingSlot(i) }, getTunables().slots ?? {}).layer ?? 0);
  const la = layerOf(a), lb = layerOf(b);
  if (la === lb) { await patchStyleData(a, { layer: lb + 1 }); return [lb + 1, lb]; }
  await patchStyleData(a, { layer: lb }); await patchStyleData(b, { layer: la });
  return [lb, la];
}

/** Open or close the care window (GM only). Returns the new state, or null if not allowed. */
export async function setCareWindow(open) {
  if (!game.user?.isGM) return null;
  await game.settings.set(MODULE_ID, SETTINGS.CARE_WINDOW, !!open);
  return !!open;
}
