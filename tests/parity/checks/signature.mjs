/**
 * checks/signature.mjs — faction signatures (archetype rework A2): cleaning, sign counting, the module's own ones.
 */

import { cleanSignature, signKinds, signatureSummary } from "../../../scripts/engine/signature.mjs";
import FACTIONS from "../../../scripts/config/factions.mjs";
import { SC_SLOTS, STYLE_KEYS } from "../../../scripts/constants.mjs";
import BRANDS from "../../../scripts/config/brands.mjs";

export default function signatureChecks() {
  const vocab = { garments: SC_SLOTS, styles: STYLE_KEYS, brands: Object.keys(BRANDS.BRANDS ?? {}) };
  const raw = {
    motifs: "Skull, skull, Maelstrom logo", pieces: [{ garment: "jacket", style: "gangColors", note: "studded" }, { garment: "spaceship" }],
    brands: ["kiroshi", "nope"], chrome: ["combat_chrome", "laser_eyes"], uniform: null, notes: "Red, black and too much chrome.", guessed: ["palette", "nonsense"],
  };
  const { signature, dropped } = cleanSignature(raw, vocab);
  const checks = [
    {
      name: "signature — cleaned against the vocabulary, duplicates gone, unknowns reported",
      actual: { motifs: signature.motifs, pieces: signature.pieces.length, brands: signature.brands, chrome: signature.chrome, guessed: signature.guessed, dropped: dropped.length },
      expected: { motifs: ["skull", "maelstrom logo"], pieces: 1, brands: ["kiroshi"], chrome: ["combat_chrome"], guessed: ["palette"], dropped: 3 },
    },
    { name: "signature — an empty one is null", actual: cleanSignature({ motifs: [], notes: "" }).signature, expected: null },
    {
      name: "signature — sign kinds besides colours, and a summary line",
      actual: { kinds: signKinds({ signature }), summary: signatureSummary({ palette: ["#c8102e", "#111111"], signature }) },
      expected: { kinds: 4, summary: "2 colours · skull, maelstrom logo · studded · kiroshi · combat chrome" },
    },
  ];
  // Every built-in signature is already clean.
  const dirty = Object.entries(FACTIONS.FACTIONS).filter(([, f]) => f.signature).filter(([, f]) => {
    const c = cleanSignature(f.signature, vocab);
    return c.dropped.length || JSON.stringify(c.signature) !== JSON.stringify(f.signature);
  }).map(([k]) => k);
  checks.push({ name: "signature — the module's own signatures are clean", actual: dirty, expected: [] });
  return checks;
}
