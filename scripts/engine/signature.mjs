/**
 * engine/signature.mjs — a faction's signature: how the street spots one of them beyond their general type (archetype
 * rework A2, accepted by the GM 2026-11-12). The faction's colours stay in `faction.palette`; everything else lives in
 * `faction.signature`:
 *
 *   signature: {
 *     motifs:  ["tiger", "gold dragon"],                       // words seen in a piece's name or description
 *     pieces:  [{ garment: "jacket", style: "asiaPop", note: "sukajan" }],   // typical visible pieces (≤ 4)
 *     brands:  ["kendachi"],                                   // brands that mark them
 *     chrome:  ["combat_chrome"],                              // chrome they're known for showing
 *     uniform: "gold_dragons_signature" | null,                // an existing uniform for the faction
 *     notes:   "How the street spots one of them.",
 *     guessed: ["palette"],                                    // what a draft inferred rather than read (GM checks)
 *     reviewed: false,                                         // the GM has checked the draft
 *   }
 *
 * Phase A3 reads signatures to decide affiliation (a faction only with its colours plus one other sign). This file is
 * the shape, its cleaning and a plain summary. Pure: no Foundry globals. Node-gated (checks/signature.mjs).
 */

export const SIGNATURE_CHROME = ["visible_chrome", "hidden_chrome", "fashionware", "bioware", "borgware", "display_chrome", "combat_chrome"];
export const SIGNATURE_FIELDS = ["palette", "motifs", "pieces", "brands", "chrome", "uniform"];
const MAX = { motifs: 6, pieces: 4, brands: 4, chrome: 3 };

const list = (v) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(/[,;]/) : []).map((x) => (typeof x === "string" ? x.trim() : x)).filter((x) => x !== "" && x != null);

/**
 * Clean a signature against the world's vocabulary. Unknown garments, styles, brands, chrome and uniforms are dropped
 * (and reported), duplicates removed, sizes capped. Returns null when nothing is left.
 * @param {object} sig
 * @param {{ garments?: string[], styles?: string[], brands?: string[], uniforms?: string[] }} [vocab]
 * @returns {{ signature: object|null, dropped: string[] }}
 */
export function cleanSignature(sig, vocab = {}) {
  const dropped = [];
  if (!sig || typeof sig !== "object") return { signature: null, dropped };
  const known = (name, set, v) => { if (!set || set.includes(v)) return true; dropped.push(`${name} "${v}"`); return false; };
  const uniq = (a) => [...new Set(a)];
  const motifs = uniq(list(sig.motifs).map((m) => String(m).toLowerCase().slice(0, 40))).slice(0, MAX.motifs);
  const pieces = (Array.isArray(sig.pieces) ? sig.pieces : [])
    .filter((p) => p && typeof p === "object" && p.garment && known("garment", vocab.garments, p.garment))
    .map((p) => ({ garment: p.garment, style: p.style && known("style", vocab.styles, p.style) ? p.style : null, note: String(p.note ?? "").trim().slice(0, 60) }))
    .slice(0, MAX.pieces);
  const brands = uniq(list(sig.brands).filter((b) => known("brand", vocab.brands, b))).slice(0, MAX.brands);
  const chrome = uniq(list(sig.chrome).filter((c) => known("chrome", SIGNATURE_CHROME, c))).slice(0, MAX.chrome);
  const uniform = sig.uniform && known("uniform", vocab.uniforms, sig.uniform) ? sig.uniform : null;
  const notes = String(sig.notes ?? "").trim().slice(0, 240);
  const guessed = uniq(list(sig.guessed).filter((g) => SIGNATURE_FIELDS.includes(g) || g === "notes"));
  const out = { motifs, pieces, brands, chrome, uniform, notes, guessed, reviewed: !!sig.reviewed };
  const empty = !motifs.length && !pieces.length && !brands.length && !chrome.length && !uniform && !notes;
  return { signature: empty ? null : out, dropped };
}

/** How many kinds of sign a faction has besides colours (A3 needs colours plus at least one). */
export function signKinds(faction) {
  const s = faction?.signature;
  if (!s) return 0;
  return ["motifs", "pieces", "brands", "chrome"].filter((k) => s[k]?.length).length + (s.uniform ? 1 : 0);
}

/** One plain line for lists: "red and black · skull, logo · studded jacket · combat chrome". */
export function signatureSummary(faction, { labels = {} } = {}) {
  const s = faction?.signature ?? {};
  const parts = [];
  if (faction?.palette?.length) parts.push(`${faction.palette.length} colour${faction.palette.length > 1 ? "s" : ""}`);
  if (s.motifs?.length) parts.push(s.motifs.slice(0, 3).join(", "));
  if (s.pieces?.length) parts.push(s.pieces.map((p) => p.note || labels[p.garment] || p.garment).slice(0, 2).join(", "));
  if (s.brands?.length) parts.push(s.brands.map((b) => labels[b] ?? b).join(", "));
  if (s.chrome?.length) parts.push(s.chrome.map((c) => c.replace(/_/g, " ")).join(", "));
  if (s.uniform) parts.push("uniform");
  return parts.join(" · ");
}
