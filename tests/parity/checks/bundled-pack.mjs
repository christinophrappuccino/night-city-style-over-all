/**
 * checks/bundled-pack.mjs — the fan pack that ships with the module (content/streets-of-2045.json, 2026-11-13):
 * it imports cleanly, carries the R. Talsorian disclaimer, and holds no book page references.
 */

import { readFileSync } from "node:fs";
import { validatePack, packCounts } from "../../../scripts/services/content-pack.mjs";
import FACTIONS_SEED from "../../../scripts/config/factions.mjs";

export default function bundledPackChecks() {
  const raw = readFileSync("content/streets-of-2045.json", "utf8");
  const pack = JSON.parse(raw);
  const v = validatePack(pack, { factions: FACTIONS_SEED.FACTIONS });
  const c = packCounts(pack);
  return [
    {
      name: "bundled pack — Streets of 2045 validates, keeps its counts, carries the disclaimer and no page refs",
      actual: {
        ok: v.ok, errors: v.errors.length, id: pack.id,
        counts: { factions: c.factions, districts: c.districts, gates: c.gates, brands: c.brands, items: c.items },
        disclaimer: /Homebrew Content Policy of R\. Talsorian Games/.test(pack.note ?? ""),
        pageRefs: (raw.match(/"_src"|\bp\.\s?\d{1,3}\b/g) ?? []).length,
        bookTitleInName: /Night City 2045/i.test(pack.name ?? ""),
        // GM 2026-11-13: no security codes in the public version, no crude slogan in the motifs.
        securityCodes: (raw.match(/Code \d+|Security:|"securityCode"/g) ?? []).length,
        slogan: /fuck/i.test(raw),
      },
      expected: {
        ok: true, errors: 0, id: "nc2045-public",
        counts: { factions: 104, districts: 27, gates: 411, brands: 12, items: 15 },
        disclaimer: true, pageRefs: 0, bookTitleInName: false, securityCodes: 0, slogan: false,
      },
    },
  ];
}
