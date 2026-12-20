/**
 * checks/macros.mjs — the Style Over All Macros compendium (packs-src/ncsoa-macros, 2026-12-13).
 *  1. every source turns into a Macro that parses the way Foundry runs it, with a good, unique id and a name;
 *  2. every api.<name> a macro calls is on the public API (scripts/api.mjs), every icon is in the module;
 *  3. the pack is listed in module.json.
 */

import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { macroDocFromSource, validateMacroDocs } from "../../../tools/macro-pack.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SRC = join(root, "packs-src", "ncsoa-macros");

export default function macroChecks() {
  const files = readdirSync(SRC).filter((f) => f.endsWith(".js"));
  const docs = files.map((f) => macroDocFromSource(readFileSync(join(SRC, f), "utf8"), f));
  const apiText = readFileSync(join(root, "scripts", "api.mjs"), "utf8");
  const apiKeys = new Set([...apiText.matchAll(/^ {4}(\w+)(?::|,|\s*\()/gm)].map((m) => m[1]));
  const unknownApi = [...new Set(docs.flatMap((d) => [...d.command.matchAll(/\bapi\.(\w+)/g)].map((m) => m[1])))]
    .filter((k) => !apiKeys.has(k));
  const missingIcons = docs.filter((d) => !existsSync(join(root, d.img.replace("modules/night-city-style-over-all/", ""))))
    .map((d) => d.name);
  const manifest = JSON.parse(readFileSync(join(root, "module.json"), "utf8"));
  const listed = manifest.packs?.some((p) => p.name === "ncsoa-macros" && p.type === "Macro");
  return [{
    name: "macros — every macro builds and parses, calls only the public API, has its icon, and the pack is listed",
    actual: { count: docs.length >= 10, errors: validateMacroDocs(docs), unknownApi, missingIcons, listed,
      metaStripped: docs.every((d) => !d.command.includes("//@")) },
    expected: { count: true, errors: [], unknownApi: [], missingIcons: [], listed: true, metaStripped: true },
  }];
}
