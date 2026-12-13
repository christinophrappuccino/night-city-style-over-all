/**
 * build-drop.mjs — build the clothing drops into the Clothing Drops add-on module (2026-12-13).
 *
 * The add-on has its own repository (night-city-style-over-all-drops), checked out beside this module in
 * Data/modules. The build lives here because it draws with this module's engine and garment icons.
 *
 *   npm run build:drops                                  check and build ../night-city-style-over-all-drops
 *   npm run build:drops -- --check                       check only
 *   node tools/build-drop.mjs --out <add-on folder> [--src <drops folder>]   (CI; --src defaults to <out>/drops-src)
 *
 * For each <src>/<id>.json (files starting with "_" are skipped): validate it (tools/drops/drop-lib.mjs), draw
 * each item's icon, and write into the add-on folder
 *   packs/clothing-drops     the clothing compendium (one folder per drop)
 *   packs/clothing-drop-tables  one roll table per drop (results point at the drop's items)
 *   ncsoa-icons/<id>/*.svg   the items' icons
 *   content/<id>.json        the drop's brands (and any shops, trends, uniforms) as a content pack
 *   drops.json               the list the add-on registers with Style Over All
 *   scripts/drops.mjs        the same list, for the add-on's script
 * The built parts are gitignored in the add-on; its release workflow builds them.
 */

import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compilePack } from "@foundryvtt/foundryvtt-cli";
import BRANDS_SEED from "../scripts/config/brands.mjs";
import FACTIONS_SEED from "../scripts/config/factions.mjs";
import { validateDrop, buildDrop, checkContentPack, registration, DROPS_PACK, DROPS_TABLES_PACK } from "./drops/drop-lib.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const OUT = resolve(arg("--out") ?? join(root, "..", "night-city-style-over-all-drops"));
const SRC = resolve(arg("--src") ?? join(OUT, "drops-src"));
if (!existsSync(join(OUT, "module.json"))) {
  console.error(`No add-on module at ${OUT} (no module.json). Check out night-city-style-over-all-drops there, or pass --out.`);
  process.exit(1);
}
const ICONS = join(root, "icons", "garments-detailed");
const checkOnly = process.argv.includes("--check");

const knownBrands = BRANDS_SEED.BRANDS ?? {};
const iconSvg = (kind) => readFileSync(join(ICONS, `${kind}.svg`), "utf8");

const files = existsSync(SRC) ? readdirSync(SRC).filter((f) => f.endsWith(".json") && !f.startsWith("_")).sort() : [];
if (!files.length) {
  console.error(`No drops found in ${SRC}.`);
  process.exit(1);
}

let failed = false;
const built = [];
const seenIds = new Map();
const seenBrands = new Map();
for (const [n, file] of files.entries()) {
  let drop;
  try { drop = JSON.parse(readFileSync(join(SRC, file), "utf8")); } catch (e) {
    failed = true;
    console.error(`✗ ${file}: not valid JSON (${e.message})`);
    continue;
  }
  const v = validateDrop(drop, { knownBrands });
  if (file !== `${drop.id}.json`) v.warnings.push(`the file name should be ${drop.id}.json`);
  for (const key of Object.keys(drop.brands ?? {})) {
    if (seenBrands.has(key)) v.warnings.push(`brand ${key} is also defined by ${seenBrands.get(key)}; the drop imported last wins`);
    seenBrands.set(key, drop.id);
  }
  if (!v.ok) {
    failed = true;
    console.error(`✗ ${file}: ${v.errors.length} problem(s)`);
    for (const e of v.errors) console.error(`    ${e}`);
    for (const w of v.warnings) console.error(`    (warning) ${w}`);
    continue;
  }
  let out;
  try { out = buildDrop(drop, { iconSvg, knownBrands, sort: (n + 1) * 100 }); } catch (e) {
    failed = true;
    console.error(`✗ ${file}: build failed (${e.message})`);
    continue;
  }
  const pc = checkContentPack(out.contentPack, FACTIONS_SEED.FACTIONS);
  if (!pc.ok) {
    failed = true;
    console.error(`✗ ${file}: its content pack wouldn't import: ${pc.errors.join("; ")}`);
    continue;
  }
  for (const doc of [out.folder, ...out.items]) {
    if (seenIds.has(doc._id)) { failed = true; console.error(`✗ ${file}: id ${doc._id} clashes with ${seenIds.get(doc._id)}`); }
    seenIds.set(doc._id, `${drop.id}/${doc.name}`);
  }
  for (const w of [...v.warnings, ...pc.warnings]) console.warn(`  ! ${drop.id}: ${w}`);
  console.log(`✓ ${drop.id} ${drop.release}: ${out.items.length} item(s), ${Object.keys(drop.brands ?? {}).length} brand(s)`);
  built.push({ drop, out });
}

if (failed) {
  console.error("Nothing written: fix the problems above.");
  process.exit(1);
}
if (checkOnly) process.exit(0);

// Write everything fresh, so a removed item or drop leaves nothing behind.
const stage = join(OUT, ".build", DROPS_PACK);
const tableStage = join(OUT, ".build", DROPS_TABLES_PACK);
for (const dir of [join(OUT, ".build"), join(OUT, "ncsoa-icons"), join(OUT, "content")]) rmSync(dir, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
mkdirSync(tableStage, { recursive: true });
for (const { drop, out } of built) {
  writeFileSync(join(stage, `_folder-${drop.id}.json`), JSON.stringify(out.folder, null, 2));
  for (const doc of out.items) writeFileSync(join(stage, `${drop.id}-${doc._id}.json`), JSON.stringify(doc, null, 2));
  writeFileSync(join(tableStage, `${drop.id}.json`), JSON.stringify(out.table, null, 2));
  for (const icon of out.icons) {
    const path = join(OUT, "ncsoa-icons", icon.file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, icon.svg);
  }
  mkdirSync(join(OUT, "content"), { recursive: true });
  writeFileSync(join(OUT, "content", `${drop.id}.json`), JSON.stringify(out.contentPack, null, 2));
}
const regs = built.map(({ drop }) => registration(drop));
writeFileSync(join(OUT, "drops.json"), JSON.stringify(regs, null, 2));
writeFileSync(join(OUT, "scripts", "drops.mjs"), `// Written by npm run build:drops (tools/build-drop.mjs). Don't edit.\nexport default ${JSON.stringify(regs, null, 2)};\n`);

const packs = [[stage, join(OUT, "packs", DROPS_PACK)], [tableStage, join(OUT, "packs", DROPS_TABLES_PACK)]];
for (const [, packOut] of packs) {
  try {
    rmSync(packOut, { recursive: true, force: true });
  } catch (e) {
    console.error(`✗ Couldn't replace ${packOut} (${e.code}). Close Foundry, then build again.`);
    process.exit(1);
  }
}
for (const [src, packOut] of packs) await compilePack(src, packOut, { log: false });
rmSync(join(OUT, ".build"), { recursive: true, force: true });
console.log(`Built ${built.length} drop(s) → ${OUT} (packs/${DROPS_PACK}, packs/${DROPS_TABLES_PACK}, ncsoa-icons/, content/, drops.json)`);
