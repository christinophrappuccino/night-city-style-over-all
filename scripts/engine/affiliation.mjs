/**
 * engine/affiliation.mjs — "whose are you?" (archetype rework A3, accepted by the GM 2026-11-12).
 *
 * The type read (archetypes.mjs) says what someone is: a booster, corpo muscle, a student. This read says whose they
 * are, and only on evidence: a faction is read when its colours show on the visible outfit PLUS at least one other
 * sign from its signature (a motif, a typical piece, a brand, the chrome it shows, gear tagged to it, its uniform),
 * AND the type fits the faction's family. Strong colours alone are a "might be with" hint, never a read; a faction's
 * colours on the wrong type ("a suit in Maelstrom red") are flagged as off-type, not read.
 *
 * Pure: consumes pieces the service already extracted (no Foundry, no items). Explainable, tunable (affiliation.*).
 */

import { factionTones } from "./auto-tone.mjs";
import { getTunables } from "../config/tunables.mjs";
import { colorMatchesPalette } from "./colors.mjs";
import { result, component } from "./explain.mjs";

const VISIBLE_CHROME = new Set(["visible_chrome", "fashionware", "borgware", "display_chrome", "combat_chrome"]);
const words = (s) => String(s ?? "").toLowerCase();
const hasWord = (text, motif) => {
  const m = words(motif).trim();
  if (!m) return false;
  return new RegExp(`(^|[^a-z0-9])${m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(text);
};

/**
 * @param {object} p
 * @param {{ id, name, text, garment, style, colors: string[], brand, factions: object }[]} p.pieces  visible pieces only
 * @param {string[]} p.chromeShown        chrome categories on show (count > 0)
 * @param {Object<string, "full"|"partial"|null>} [p.uniformGrades]  faction key → its uniform's match grade
 * @param {{ key, confidence }[]} p.types  the type read (detectAllArchetypes output)
 * @param {object} p.factions             FACTIONS (with palette and signature)
 * @param {object} p.archetypeDefs        FACTION_ARCHETYPES (for each faction's family)
 * @param {boolean} [p.knowing=true]      the observer knows the scene: motifs and brands count
 * @param {object} [p.colorTunables]      tunables.color (palette matching)
 * @returns explainable result + { entries, read, hints, top }
 */
export function affiliationRead({ pieces = [], chromeShown = [], uniformGrades = {}, types = [], factions = {}, archetypeDefs = {}, knowing = true, colorTunables = {}, tones = [] }, tunables = getTunables()) {
  const T = tunables.affiliation;
  const shown = new Set(chromeShown.filter((c) => VISIBLE_CHROME.has(c)));
  const colored = pieces.filter((p) => p.colors?.length);
  // The type read's families (top few above the floor) — a faction must fit one of them to be read.
  const topTypes = types.filter((t) => !t.isUnaffiliated && (t.confidence ?? 0) >= T.typeFloor).slice(0, T.typeTop);
  const families = new Set(topTypes.flatMap((t) => [t.key, archetypeDefs[t.key]?.parent].filter(Boolean)));

  const entries = [];
  for (const [key, f] of Object.entries(factions)) {
    const sig = f.signature ?? {};
    const palette = Array.isArray(f.palette) ? f.palette : [];
    const signs = [];

    // Colours: enough of the coloured visible pieces sit on the faction's palette.
    let matched = 0;
    if (palette.length && colored.length) {
      matched = colored.filter((p) => p.colors.some((h) => colorMatchesPalette(h, palette, colorTunables))).length;
    }
    const coverage = colored.length ? matched / colored.length : 0;
    const colours = matched >= T.colours.minPieces && coverage >= T.colours.coverageMin;
    if (colours) signs.push({ kind: "colours", detail: `${matched} of ${colored.length} coloured pieces in their colours`, pts: T.weights.colours });

    // The other signs.
    const motif = knowing ? (sig.motifs ?? []).find((m) => pieces.some((p) => hasWord(words(`${p.name} ${p.text}`), m))) : null;
    if (motif) signs.push({ kind: "motif", detail: `"${motif}" on their gear`, pts: T.weights.motif });
    const piece = (sig.pieces ?? []).find((sp) => pieces.some((p) => p.garment === sp.garment && (!sp.style || p.style === sp.style)));
    if (piece) signs.push({ kind: "piece", detail: piece.note || `their ${piece.garment}`, pts: T.weights.piece });
    const brand = knowing ? (sig.brands ?? []).find((b) => pieces.some((p) => p.brand === b)) : null;
    if (brand) signs.push({ kind: "brand", detail: `${brand} gear`, pts: T.weights.brand });
    const chrome = (sig.chrome ?? []).find((c) => shown.has(c));
    // Common chrome (fashionware, combat chrome…) adds to the score but isn't enough of a sign by itself.
    if (chrome) signs.push({ kind: "chrome", detail: chrome.replace(/_/g, " "), pts: T.weights.chrome, weak: !(T.distinctiveChrome ?? []).includes(chrome) });
    const tagged = pieces.filter((p) => (p.factions?.[key] ?? 0) > 0);
    if (tagged.length) signs.push({ kind: "gear", detail: `${tagged.map((p) => p.name).slice(0, 2).join(", ")} marked as theirs`, pts: T.weights.gear });
    const grade = uniformGrades[key] ?? null;
    if (grade === "full") signs.push({ kind: "uniform", detail: "their full uniform", pts: T.weights.uniformFull });
    else if (grade === "partial") signs.push({ kind: "uniform", detail: "part of their uniform", pts: T.weights.uniformPartial, weak: true });

    if (!signs.length) continue;
    // Tone (2026-11-12): the look leads with the tones this faction wears. Weak: it adds to the score but never
    // makes a read by itself, and only counts beside a real sign.
    const theirTones = factionTones(f, archetypeDefs, tunables.tone ?? {});
    const toneHit = tones.find((t) => theirTones.includes(t));
    if (toneHit) signs.push({ kind: "tone", detail: `reads ${toneHit}, as they do`, pts: T.weights.tone ?? 10, weak: true });
    const others = signs.filter((s) => s.kind !== "colours" && !s.weak).length;
    // A full uniform carries the colours with it.
    const hasColours = colours || grade === "full";
    const evidence = hasColours && (others >= T.minOtherSigns || grade === "full");
    const typeFits = !f.archetype || families.has(f.archetype) || families.has(archetypeDefs[f.archetype]?.parent);
    const read = evidence && typeFits;
    const offType = evidence && !typeFits;
    const hint = !evidence && colours && (matched >= T.hint.minPieces || (coverage >= T.hint.coverageMin && matched >= 2));
    const raw = signs.reduce((n, s) => n + s.pts, 0);
    const score = Math.min(100, Math.round(raw * (typeFits ? 1 : T.offTypeFactor)));
    entries.push({ key, label: f.label || key, score, read, hint, offType, typeFits, signs, coverage: Math.round(coverage * 100) });
  }
  // Order: read, then off-type (their signs on the wrong type), then colour hints, then the rest; by score within.
  const rank = (e) => (e.read ? 3 : e.offType ? 2 : e.hint ? 1 : 0);
  entries.sort((a, b) => rank(b) - rank(a) || b.score - a.score);
  const read = entries.filter((e) => e.read).map((e) => e.key);
  const hints = entries.filter((e) => e.hint).map((e) => e.key);
  const top = entries.find((e) => e.read) ?? null;
  const off = top ? null : entries.find((e) => e.offType) ?? null;
  const hint = top || off ? null : entries.find((e) => e.hint) ?? null;
  const lead = top ?? off;
  return {
    ...result({
      value: top?.key ?? null,
      label: top ? `Reads as ${top.label}` : off ? `Wearing ${off.label}'s signs` : hint ? `Might be with ${hint.label}` : "No affiliation",
      blurb: top
        ? `${top.signs.map((s) => s.detail).join("; ")}.`
        : off ? `${off.signs.map((s) => s.detail).join("; ")}, but they don't look the type: it reads as borrowed, not belonging.`
        : hint ? "Their colours, but nothing else of theirs: a guess, not a read." : "Nothing on show ties them to a faction.",
      components: (lead?.signs ?? []).map((s) => component(s.kind, s.pts, s.detail)),
      tunablesApplied: { affiliation: T },
    }),
    entries, read, hints, top,
  };
}

/**
 * Which factions someone reads as, for doors, tension, district danger and observer stance. With an active
 * affiliation read: the factions it reads. Without one (the classic model, or no read computed): every faction whose
 * archetype is among the top type reads above the floor — the old behaviour.
 * @param {{ affiliation?: object, archetypes?: object[] }} t   reads or tokenData
 * @param {object} factions
 * @param {{ floor?: number, top?: number }} [opts]
 * @returns {Set<string>}
 */
export function readFactionKeys(t, factions, { floor = 0, top = 3 } = {}) {
  if (t?.affiliation?.active) return new Set(t.affiliation.read ?? []);
  const keys = new Set();
  for (const a of (t?.archetypes ?? []).slice(0, top)) {
    if ((a.confidence ?? 0) < floor) continue;
    for (const [k, f] of Object.entries(factions ?? {})) if (f.archetype === a.key) keys.add(k);
  }
  return keys;
}
