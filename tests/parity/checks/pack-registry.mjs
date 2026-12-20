/**
 * checks/pack-registry.mjs — content packs other modules offer (2026-12-13): registrations are checked, listed with
 * this world's imported state, and a newer release shows as an update.
 */

import { registerContentPack, registeredPacks, clearRegisteredPacks, packOffers, compareRelease } from "../../../scripts/services/content-pack-registry.mjs";
import { mergePackIntoCustom } from "../../../scripts/services/content-pack.mjs";

export default function packRegistryChecks() {
  clearRegisteredPacks();
  const good = registerContentPack({ id: "drop-a", module: "drops", file: "content/drop-a.json", name: "Drop A", release: "1.2.0" });
  registerContentPack({ id: "drop-b", module: "drops", file: "content/drop-b.json", release: "1.0.0" });
  registerContentPack({ id: "drop-a", module: "drops", file: "content/drop-a.json", name: "Drop A", release: "1.3.0" }); // replaces
  const bad = registerContentPack({ id: "x y", module: "", file: "../evil.js", release: "v2" });
  const imported = [{ id: "drop-a", release: "1.2.0" }];
  const offers = packOffers(imported, (m) => (m === "drops" ? "Clothing Drops" : null));
  const meta = mergePackIntoCustom({}, { format: "ncsoa-content-pack", version: 1, id: "drop-a", release: "1.3.0", custom: {} }).custom._packs["drop-a"];
  clearRegisteredPacks();
  return [
    {
      name: "pack registry — registrations are checked, re-registering replaces, offers show imported and update",
      actual: {
        good: good.ok, bad: bad.ok, badErrors: bad.errors.length,
        count: offers.length,
        a: { release: offers[0].release, imported: offers[0].imported, update: offers[0].update, from: offers[0].from, path: offers[0].path },
        b: { imported: offers[1].imported, update: offers[1].update, name: offers[1].name },
        order: [compareRelease("1.10.0", "1.9.9") > 0, compareRelease("1.0.0", "1.0.0") === 0, compareRelease(null, "0.0.1") < 0],
        metaRelease: meta.release,
        cleared: registeredPacks().length,
      },
      expected: {
        good: true, bad: false, badErrors: 4, count: 2,
        a: { release: "1.3.0", imported: true, update: true, from: "Clothing Drops", path: "modules/drops/content/drop-a.json" },
        b: { imported: false, update: false, name: "drop-b" },
        order: [true, true, true], metaRelease: "1.3.0", cleared: 0,
      },
    },
  ];
}
