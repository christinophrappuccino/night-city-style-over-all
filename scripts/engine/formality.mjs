/**
 * formality.mjs — dress register aggregation (guide §28, M9.1).
 *
 * NEW engine work (no macro reference — §28 scheduled aggregation for M4–M7
 * but only the schema field landed; designed from §28). Aggregates per-item
 * `formality` (0 intimate · 1 casual · 2 street · 3 formal · 4 ceremonial)
 * into the outfit's DRESS REGISTER.
 *
 * Discipline (§28): register is an occasion axis, orthogonal to vibe (you can
 * be elegantly casual or sleazily formal). It powers systems that already
 * exist — scene-gate dress codes, disguise (passing as corpo needs the right
 * register), district fit — it is not a score.
 *
 * Aggregation: weighted mean over the equipped clothing set. An item with no
 * authored formality reads as the default register (§28: absent = street 2);
 * weights are the §29.1 read factors (readPriority × visibility), so in the
 * observed view a gown sealed under a grey coat doesn't set the register —
 * the same factors the styleData aggregation uses (engine/visibility.mjs).
 * Items weighted to 0 drop from numerator AND denominator.
 *
 * Pure: items + tunables in, explainable result out.
 */

import * as cpr from "../data/cpr-adapter.mjs";
import { getStyleData } from "../data/flags.mjs";
import { FORMALITY_LABELS } from "../constants.mjs";
import { result, component } from "./explain.mjs";

// The garments that make an outfit (tops, bottoms, one-pieces, outerwear): while one is on, guessed underthings
// barely count toward the register.
const MAIN_GARMENTS = new Set(["shirt", "undershirt", "overshirt", "jacket", "coat", "cloak", "cape", "vest", "dress", "robe", "bodysuit", "pants", "skirt", "shorts", "leggings", "sari", "hakama", "apron"]);

const clampRegister = (n) => Math.min(FORMALITY_LABELS.length - 1, Math.max(0, n));

/**
 * Aggregate the equipped set's dress register.
 *
 * @param {object} p
 * @param {object[]} p.items  the actor's items (or a hypothetical set)
 * @param {Record<string, number>} [p.factors] per-item read weights
 *   (engine/visibility.mjs factors, view already chosen). Absent id = 1.
 * @param {object} [formalityTunables] tunables.formality group
 * @returns explainable result:
 *   value    — weighted mean register (float)
 *   register — rounded 0–4
 *   labelKey — FORMALITY_LABELS[register]
 *   counted / authoredCount — how many pieces weighed in / carried the field
 */
export function dressRegister({ items = [], factors, guess = null, guessTunables = {} } = {}, formalityTunables = {}) {
  const T = formalityTunables;
  const fallback = T.defaultRegister ?? 2;

  const components = [];
  let weighted = 0;
  let totalWeight = 0;
  let counted = 0;
  let authoredCount = 0;

  // With a guesser (2026-11-12, engine/auto-tone.mjs): pieces without an authored register get a guess; pieces
  // with no opinion (shoes, a plain tee, jewellery) follow the rest of the outfit instead of pulling it to Street;
  // guessed underthings barely count while a main garment is on. Without one: the original §28 behaviour.
  // guess(item, styleData) → { register, why, slot } | { register: null, slot } | null
  const G = guessTunables.register ?? {};
  const pieces = [];
  for (const item of items) {
    if (item.type !== cpr.ITEM_TYPE.CLOTHING || !cpr.isEquipped(item)) continue;
    const weight = factors && factors[item.id] !== undefined ? factors[item.id] : 1;
    if (weight === 0) continue; // fully covered — doesn't set the register
    const sd = getStyleData(item) ?? {};
    const authored = Number.isFinite(sd.formality);
    const g = guess ? guess(item, sd) : null;
    pieces.push({ item, sd, weight, authored, g: !authored && g?.register != null ? g : null, slot: g?.slot ?? sd.scSlot ?? null });
  }
  for (const p of pieces) {
    p.reg = p.authored ? clampRegister(p.sd.formality) : p.g ? clampRegister(p.g.register) : fallback;
    p.main = MAIN_GARMENTS.has(p.slot ?? "");
  }
  // With a guesser the main garments lead (tops, bottoms, one-pieces, outerwear): they always count, as Street when
  // they say nothing, so a blazer over jeans and a tee reads Street and loafers under a tee don't make it Formal.
  // Shoes and accessories only count when they clash with the main garments by accessoryPull steps or more
  // (flip-flops with a gown), at accessoryWeight. With no main garment on, whatever has an opinion sets it.
  let opinionated = guess ? pieces.filter((p) => p.authored || p.g || p.main) : pieces;
  const mainOn = guess ? pieces.some((p) => p.main && p.reg > 0) : opinionated.some((p) => p.main && p.reg > 0);
  let mainMean = null;
  const main = guess ? opinionated.filter((p) => p.main) : [];
  if (main.length) {
    const mw = (p) => p.weight * (p.authored ? 1 : G.guessWeight ?? 0.8);
    mainMean = main.reduce((n, p) => n + p.reg * mw(p), 0) / Math.max(1e-9, main.reduce((n, p) => n + mw(p), 0));
    opinionated = opinionated.filter((p) => p.main || Math.abs(p.reg - mainMean) >= (G.accessoryPull ?? 2));
  }
  for (const p of opinionated) {
    const { item, authored, g, reg } = p;
    let weight = p.weight;
    if (g || (guess && !authored)) weight *= G.guessWeight ?? 0.8;
    if (g && reg === 0 && mainOn) weight *= G.intimateUnderWeight ?? 0.1;
    if (mainMean != null && !p.main) weight *= G.accessoryWeight ?? 0.5;
    weighted += reg * weight;
    totalWeight += weight;
    counted += 1;
    if (authored) authoredCount += 1;
    components.push(component(
      `${item.name} · ${FORMALITY_LABELS[reg]}`, reg,
      `${authored ? "authored" : g ? `guessed from ${g.why}` : guess ? "nothing to go on, so Street" : "default"}${weight !== 1 ? ` · weight ${Math.round(weight * 100) / 100}` : ""}`
    ));
  }
  const guessedCount = opinionated.filter((p) => p.g).length;

  const value = totalWeight > 0 ? weighted / totalWeight : fallback;
  const register = clampRegister(Math.round(value));
  const labelKey = FORMALITY_LABELS[register];

  const blurb = counted === 0
    ? `Nothing worn sets a register — reads ${FORMALITY_LABELS[fallback]} by default.`
    : guessedCount
      ? `The outfit registers as ${labelKey} (${Math.round(value * 100) / 100}), ${authoredCount ? "partly " : ""}guessed from what the pieces are.`
    : authoredCount === 0
      ? `No piece authors a register — the outfit defaults to ${labelKey}.`
      : `The outfit registers as ${labelKey} (${Math.round(value * 100) / 100}).`;

  return {
    ...result({ value, label: labelKey, blurb, components, tunablesApplied: { "formality.*": T } }),
    register, labelKey, counted, authoredCount, guessedCount,
  };
}

/**
 * Register distance vs a requirement — the shared mismatch math for gates,
 * disguise, and district fit (§28).
 * @param {object} p
 * @param {number} p.register  the outfit's register (0–4)
 * @param {number} p.required  the required/target register
 * @param {number} [p.tolerance] steps of slack before it counts
 * @returns {{ distance:number, steps:number, ok:boolean }} steps = distance
 *   beyond tolerance (what penalties scale on)
 */
export function registerMismatch({ register, required, tolerance = 0 }) {
  const distance = Math.abs(register - required);
  const steps = Math.max(0, distance - tolerance);
  return { distance, steps, ok: steps === 0 };
}
