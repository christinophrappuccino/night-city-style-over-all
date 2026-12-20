/**
 * apps/components/venue-options.mjs — venue (scene gate) options for a picker, grouped by district (2026-11-12).
 * Venues without a district are "Anywhere" (the generic ones). The scene's own district comes first.
 */

/**
 * @param {object} gates      { key: { name, district? } }
 * @param {object} districts  { KEY: { name } }
 * @param {{ selected?: string|null, district?: string|null, none?: string|null }} [opts]
 * @returns {{ key, name, group, selected }[]}
 */
export function venueOptions(gates, districts, { selected = null, district = null, none = "No venue" } = {}) {
  const dName = (k) => (k ? districts?.[k]?.name ?? k.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : "Anywhere");
  const rank = (g) => (g.district && g.district === district ? 0 : !g.district ? 1 : 2);
  const list = Object.entries(gates ?? {}).map(([k, g]) => ({ key: k, name: g.name || k, group: dName(g.district), r: rank(g), selected: k === selected }))
    .sort((a, b) => a.r - b.r || a.group.localeCompare(b.group) || a.name.localeCompare(b.name))
    .map(({ r, ...o }) => o);
  return none == null ? list : [{ key: "", name: none, group: "", selected: !selected }, ...list];
}
