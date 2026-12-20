/**
 * build-packs.mjs — compile packs-src/ JSON into LevelDB compendium packs (M8).
 *
 *   npm run build:packs                 (all of them)
 *   npm run build:packs -- ncsoa-macros (just the named ones; a running Foundry locks the packs it has open)
 *
 * Each subdirectory of packs-src/ becomes packs/<name> via the Foundry CLI
 * (@foundryvtt/foundryvtt-cli). Source files are one document per JSON, with
 * `_id` (16 alphanumerics) and `_key` ("!items!<id>"). The built packs/ tree is
 * gitignored — CI builds it for releases; build locally to test in your world.
 *
 * Also validates the sources first: id format, key match, duplicate ids, and
 * that every clothing item carries a styleData flag (the catalog's whole point).
 *
 * A pack whose sources are .js files is a MACRO pack (tools/macro-pack.mjs): each file is one macro, its script
 * headed by //@ id / name / img lines. They're turned into Macro documents in a temp folder, then compiled.
 *
 * Spec: SC-Module-Architecture-Guide.md §6 M8.
 */

import { readdirSync, readFileSync, statSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { compilePack } from "@foundryvtt/foundryvtt-cli";
import { macroDocFromSource, validateMacroDocs } from "./macro-pack.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(root, "packs-src");
const OUT = join(root, "packs");

const ID_RE = /^[a-zA-Z0-9]{16}$/;

function validatePack(dir) {
  const errors = [];
  const ids = new Set();
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const doc = JSON.parse(readFileSync(join(dir, file), "utf8"));
    if (!ID_RE.test(doc._id ?? "")) errors.push(`${file}: bad _id "${doc._id}"`);
    if (doc._key !== `!items!${doc._id}`) errors.push(`${file}: _key mismatch`);
    if (ids.has(doc._id)) errors.push(`${file}: duplicate _id ${doc._id}`);
    ids.add(doc._id);
    if (doc.type === "clothing" && !doc.flags?.["night-city-style-over-all"]?.styleData) {
      errors.push(`${file}: clothing item without a styleData flag`);
    }
  }
  return { errors, count: ids.size };
}

const only = process.argv.slice(2);
const packs = readdirSync(SRC).filter((d) => statSync(join(SRC, d)).isDirectory() && (!only.length || only.includes(d)));
if (!packs.length) {
  console.error("No pack sources found in packs-src/.");
  process.exit(1);
}

let failed = false;
for (const name of packs) {
  let dir = join(SRC, name);
  const scripts = readdirSync(dir).filter((f) => f.endsWith(".js"));
  if (scripts.length) {
    const docs = scripts.map((f) => macroDocFromSource(readFileSync(join(dir, f), "utf8"), f));
    const errors = validateMacroDocs(docs);
    if (errors.length) {
      failed = true;
      console.error(`✗ ${name}: ${errors.length} problem(s)`);
      for (const e of errors) console.error(`    ${e}`);
      continue;
    }
    const tmp = mkdtempSync(join(tmpdir(), "ncsoa-macros-"));
    for (const d of docs) writeFileSync(join(tmp, `${d._id}.json`), JSON.stringify(d, null, 2));
    await compilePack(tmp, join(OUT, name), { log: false });
    rmSync(tmp, { recursive: true, force: true });
    console.log(`✓ ${name}: ${docs.length} macro(s) → packs/${name}`);
    continue;
  }
  const { errors, count } = validatePack(dir);
  if (errors.length) {
    failed = true;
    console.error(`✗ ${name}: ${errors.length} problem(s)`);
    for (const e of errors) console.error(`    ${e}`);
    continue;
  }
  await compilePack(dir, join(OUT, name), { log: false });
  console.log(`✓ ${name}: ${count} document(s) → packs/${name}`);
}

process.exit(failed ? 1 : 0);
