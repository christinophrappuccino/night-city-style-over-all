/**
 * services/custom-content.mjs — read/write the GM's custom content (schema 3).
 *
 * THE write path for homebrew and edited factions (and, later, districts, venues and brands). Callers hand
 * over FULL entries as they want them to read; this stores only what differs from the built-in (or the whole
 * entry for homebrew), so release fixes keep flowing into the parts the GM didn't touch.
 * Pure merge logic lives in registry-overlay.mjs (node-gated); this file touches settings.
 */

import { SETTINGS } from "../constants.mjs";
import { DataStore } from "../data/data-store.mjs";
import { REGISTRIES, EMPTY_CUSTOM_CONTENT, overlayValueFor } from "./registry-overlay.mjs";
import { REGISTRY_SEEDS } from "./engine-config.mjs";

/** A private copy of the custom content (safe to edit). */
export function getCustomContent() {
  const c = DataStore.get(SETTINGS.CUSTOM_CONTENT) ?? EMPTY_CUSTOM_CONTENT;
  return foundry.utils.deepClone({ ...EMPTY_CUSTOM_CONTENT, ...c });
}

/** The built-in entry map of a registry. */
export const builtInMap = (registry) => REGISTRIES[registry].mapOf(REGISTRY_SEEDS[registry]) ?? {};

/** What the GM has done to one entry: "homebrew" | "edited" | "hidden" | null (untouched built-in). */
export function entryStatus(registry, key, custom = getCustomContent()) {
  if (!(key in (custom[registry] ?? {}))) return null;
  const v = custom[registry][key];
  if (v === null) return "hidden";
  return builtInMap(registry)[key] ? "edited" : "homebrew";
}

/**
 * Save entries as the GM wants them to read.
 * @param {string} registry "factions" | "districts" | "gates" | "brands"
 * @param {Object<string, object|null>} entries key → full entry (null = hide a built-in / delete a homebrew)
 */
export async function saveEntries(registry, entries) {
  const custom = getCustomContent();
  const seedMap = builtInMap(registry);
  custom[registry] ??= {};
  for (const [key, entry0] of Object.entries(entries)) {
    // A GM save makes the entry theirs: drop a content pack's tag so re-importing the pack won't overwrite it.
    const entry = entry0 && typeof entry0 === "object" ? (({ _pack, ...rest }) => rest)(entry0) : entry0;
    const v = overlayValueFor(seedMap, key, entry);
    if (v === undefined) delete custom[registry][key];
    else custom[registry][key] = v;
  }
  await DataStore.set(SETTINGS.CUSTOM_CONTENT, custom);
}

/** Drop the GM's version of an entry: a built-in goes back to stock (or reappears); a homebrew is deleted. */
export async function revertEntry(registry, key) {
  const custom = getCustomContent();
  if (custom[registry]) delete custom[registry][key];
  await DataStore.set(SETTINGS.CUSTOM_CONTENT, custom);
}

/** A free snake_case key for a new homebrew entry, from its name. */
export function newKeyFor(registry, name, liveMap) {
  const base = String(name ?? "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "homebrew";
  let key = base;
  for (let n = 2; liveMap?.[key] || builtInMap(registry)[key]; n++) key = `${base}_${n}`;
  return key;
}
