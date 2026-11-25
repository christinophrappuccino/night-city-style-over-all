/**
 * apps/components/zone-figure.mjs — the body-zone icons (2026-11-25, the GM: "the icons under wearing for head/etc. we
 * should just make our own"). One small line figure; the zone is lit. Same drawing as the Demiurge sheet's Style tab.
 */

const PARTS = {
  head: '<circle cx="8" cy="3.4" r="2.4"/>',
  face: '<rect x="5.8" y="2.7" width="4.4" height="1.3" rx=".4"/>',
  neck: '<rect x="7.1" y="5.9" width="1.8" height="1.4"/>',
  torso: '<path d="M4.6 7.5h6.8l-.8 5.9H5.4z"/>',
  arms: '<path class="ln" d="M4.3 7.8 2.5 13.4M11.7 7.8l1.8 5.6"/><circle cx="2.4" cy="14.2" r=".9"/><circle cx="13.6" cy="14.2" r=".9"/>',
  waist: '<rect x="5.3" y="13.5" width="5.4" height="1.5"/>',
  legs: '<path class="ln" d="M6.1 15.2 5.7 21M9.9 15.2l.4 5.8"/>',
  feet: '<path class="ln" d="M5.7 21.7 4 22.8M10.3 21.7l1.7 1.1"/>',
  other: '<path d="m9.6 8.6 1.1 1.1-1.1 1.1-1.1-1.1z"/>',
};
const BASE = ["head", "neck", "torso", "arms", "waist", "legs", "feet"].map((k) => PARTS[k]).join("");

/** The figure for a zone key (head, face, neck, torso, arms, waist, legs, feet, other; "all" lights nothing). */
export function zoneFigure(key) {
  const lit = PARTS[key] ?? "";
  return `<svg class="ncsoa-zi${key === "all" ? " all" : ""}" viewBox="0 0 16 24" aria-hidden="true"><g class="base">${BASE}</g>${lit ? `<g class="lit">${lit}</g>` : ""}</svg>`;
}
