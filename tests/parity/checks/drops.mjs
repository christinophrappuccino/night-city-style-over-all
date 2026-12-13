/**
 * checks/drops.mjs — clothing drops (2026-12-13): the first drop (a copy in tests/fixtures/drops/) validates and builds into compendium
 * items with stable ids, valid CPR data, style data, icons and an importable content pack; the validator catches the
 * usual mistakes.
 */

import { readFileSync } from "node:fs";
import { validateDrop, buildDrop, checkContentPack, stableId } from "../../../tools/drops/drop-lib.mjs";
import { CLOTHING_TYPES } from "../../../scripts/data/cpr-adapter.mjs";
import BRANDS_SEED from "../../../scripts/config/brands.mjs";
import FACTIONS_SEED from "../../../scripts/config/factions.mjs";

const knownBrands = BRANDS_SEED.BRANDS;
const iconSvg = (kind) => readFileSync(`icons/garments-detailed/${kind}.svg`, "utf8");

export default function dropChecks() {
  const drop = JSON.parse(readFileSync("tests/fixtures/drops/hollow-saint-01.json", "utf8"));
  const v = validateDrop(drop, { knownBrands });
  const out = buildDrop(drop, { iconSvg, knownBrands });
  const again = buildDrop(drop, { iconSvg, knownBrands });
  const pc = checkContentPack(out.contentPack, FACTIONS_SEED.FACTIONS);
  const MOD = "night-city-style-over-all";

  const bad = structuredClone(drop);
  bad.id = "Bad Id";
  bad.items[0].slot = "cape-thing";
  bad.items[1].brand = "nobody";
  bad.items[2].icon = "no-such-icon";
  bad.items[3].key = bad.items[4].key;
  bad.items[4].description = "As on p. 112.";
  const vb = validateDrop(bad, { knownBrands });

  return [
    {
      name: "drops — the test drop validates and builds: 5 items in one folder, stable ids, CPR clothing data",
      actual: {
        ok: v.ok, errors: v.errors.length, items: out.items.length,
        inFolder: out.items.every((i) => i.folder === out.folder._id),
        folderKey: out.folder._key === `!folders!${out.folder._id}`,
        keys: out.items.every((i) => i._key === `!items!${i._id}` && /^[a-z0-9]{16}$/.test(i._id)),
        stable: JSON.stringify(out.items.map((i) => i._id)) === JSON.stringify(again.items.map((i) => i._id)),
        hoodieId: out.items[0]._id === stableId("hollow-saint-01", "vigil-hoodie"),
        cprTypes: out.items.map((i) => i.system.type),
        allValidTypes: out.items.every((i) => CLOTHING_TYPES.includes(i.system.type)),
        prices: out.items.map((i) => i.system.price.market),
        brandText: out.items[0].system.brand,
      },
      expected: {
        ok: true, errors: 0, items: 5, inFolder: true, folderKey: true, keys: true, stable: true, hoodieId: true,
        cprTypes: ["jacket", "jacket", "jewelry", "jewelry", "footwear"], allValidTypes: true,
        prices: [50, 500, 100, 20, 100], brandText: "Hollow Saint",
      },
    },
    {
      name: "drops — items carry style data and their own coloured icon; the content pack imports; a roll table points at the items",
      actual: {
        styleData: out.items.every((i) => i.flags[MOD].styleData._source === "drop" && i.flags[MOD].styleData.drop === "hollow-saint-01"),
        iconKind: out.items[0].flags[MOD].styleData.iconKind,
        img: out.items[0].img,
        icons: out.icons.length,
        tinted: out.icons[0].svg.includes("#1b1b22") && !/#ff00ff/i.test(out.icons[0].svg),
        brandBadge: out.icons.every((i) => i.svg.length > 200),
        packOk: pc.ok, packBrands: Object.keys(out.contentPack.custom.brands), packRelease: out.contentPack.release,
        packItems: out.contentPack.items === undefined,
        table: [out.table.formula, out.table.results.length, out.table._key.startsWith("!tables!")],
        tableResults: out.table.results.every((r, i) => r.type === 2 && r.documentCollection === "night-city-style-over-all-drops.clothing-drops"
          && r.documentId === out.items[i]._id && r.range[0] === i + 1 && r._key === `!tables.results!${out.table._id}.${r._id}`),
      },
      expected: {
        styleData: true, iconKind: "hoodie",
        img: "modules/night-city-style-over-all-drops/ncsoa-icons/hollow-saint-01/vigil-hoodie.svg",
        icons: 5, tinted: true, brandBadge: true, packOk: true, packBrands: ["hollow_saint"], packRelease: "1.0.0", packItems: true,
        table: ["1d5", 5, true], tableResults: true,
      },
    },
    {
      name: "drops — the validator catches a bad id, slot, brand, icon, duplicate key and a page reference",
      actual: {
        ok: vb.ok,
        id: vb.errors.some((e) => /needs an id/.test(e)),
        slot: vb.errors.some((e) => /slot "cape-thing"/.test(e)),
        brand: vb.errors.some((e) => /brand "nobody"/.test(e)),
        icon: vb.errors.some((e) => /icon "no-such-icon"/.test(e)),
        dupKey: vb.errors.some((e) => /duplicate key/.test(e)),
        pageRef: vb.errors.some((e) => /page reference/.test(e)),
      },
      expected: { ok: false, id: true, slot: true, brand: true, icon: true, dupKey: true, pageRef: true },
    },
  ];
}
