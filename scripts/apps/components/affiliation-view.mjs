/**
 * apps/components/affiliation-view.mjs — how windows show the affiliation read (archetype rework A5, 2026-11-12):
 * one short line next to the type, and a warning when the colours on show belong to a faction this district is
 * hostile to (or a rival of whoever runs it).
 */

/** { cls: "read"|"off"|"hint", text, why } or null (nothing to show, or the classic read). */
export function affiliationView(aff) {
  if (!aff?.active) return null;
  if (aff.top) return { cls: "read", text: aff.top.label, why: aff.blurb };
  const off = aff.entries?.find((e) => e.offType);
  if (off) return { cls: "off", text: `wearing ${off.label}'s signs`, why: aff.blurb };
  const hint = aff.entries?.find((e) => e.hint);
  if (hint) return { cls: "hint", text: `might be with ${hint.label}`, why: aff.blurb };
  return null;
}

/**
 * A warning when what's on show ties you to a faction this district doesn't welcome.
 * @param {object} aff       reads.affiliation
 * @param {object} district  the district config (factions.controlling / hostile)
 * @param {object} factions  FACTIONS
 * @returns {string|null}
 */
export function rivalColoursWarning(aff, district, factions) {
  if (!aff?.active || !district?.factions) return null;
  const shown = (aff.entries ?? []).filter((e) => e.read || e.offType || e.hint);
  const hostile = new Set(district.factions.hostile ?? []);
  const controlling = district.factions.controlling ?? [];
  for (const e of shown) {
    const rivalOf = controlling.find((c) => (factions[c]?.rivals ?? []).includes(e.key) || (factions[e.key]?.rivals ?? []).includes(c));
    if (hostile.has(e.key) || rivalOf) {
      const whose = rivalOf ? `${factions[rivalOf]?.label ?? rivalOf} turf` : `${district.name ?? "this district"}`;
      return `${e.read ? "You read as" : "You're wearing"} ${e.label}${e.read ? "" : "'s colours"} in ${whose}. Expect trouble.`;
    }
  }
  return null;
}
