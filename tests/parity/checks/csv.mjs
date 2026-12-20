/**
 * checks/csv.mjs — spreadsheets for factions, districts, venues, brands, shops, trends and uniforms (2026-11-12).
 */

import { toRows, toCsv, parseCsv, planImport, unflattenRow } from "../../../scripts/services/csv.mjs";
import SCENE_GATES from "../../../scripts/config/scene-gates.mjs";

export default function csvChecks() {
  const checks = [];
  const gates = SCENE_GATES.gates;

  // Round trip: every built-in venue survives export → parse → plan with nothing to change.
  const text = toCsv(toRows(gates, (k) => "built-in"));
  const rows = parseCsv(text);
  const plan = planImport(rows, gates);
  checks.push({
    name: "csv — the built-in venues round-trip unchanged",
    actual: { rows: rows.length, added: Object.keys(plan.added).length, changed: Object.keys(plan.changed).length, errors: plan.errors },
    expected: { rows: Object.keys(gates).length, added: 0, changed: 0, errors: [] },
  });

  // Lists, numbers, nulls and quoting.
  const header = rows.length ? Object.keys(rows[0]) : [];
  checks.push({
    name: "csv — nested criteria become dot columns, lists end in []",
    actual: { key: header[0], status: header.includes("_status"), minScore: header.includes("criteria.minStyleScore"), banned: header.includes("criteria.bannedStyles[]") },
    expected: { key: "key", status: true, minScore: true, banned: true },
  });
  checks.push({
    name: "csv — a row reads back with numbers, nulls, lists and quoted commas",
    actual: unflattenRow({ key: "x", name: "Bar, \"The\"", "criteria.minStyleScore": "300", "criteria.maxRep": "", "criteria.bannedStyles[]": "gangColors; bohemian", _status: "built-in" }),
    expected: { name: "Bar, \"The\"", criteria: { minStyleScore: 300, maxRep: null, bannedStyles: ["gangColors", "bohemian"] } },
  });

  // Editing one cell changes one entry; a new row with a name is added; a new row without one is an error.
  const edited = parseCsv(text);
  const target = edited.find((r) => r.key === "afterlife");
  target["criteria.minRep"] = "5";
  edited.push({ key: "my_dive", name: "My Dive", "criteria.bannedStyles[]": "highFashion" });
  edited.push({ key: "nameless" });
  const plan2 = planImport(edited, gates);
  checks.push({
    name: "csv — one edited cell, one new venue, one bad row",
    actual: { changed: Object.keys(plan2.changed), rep: plan2.changed.afterlife?.criteria?.minRep, keptName: plan2.changed.afterlife?.name, added: Object.keys(plan2.added), errors: plan2.errors.length },
    expected: { changed: ["afterlife"], rep: 5, keptName: gates.afterlife.name, added: ["my_dive"], errors: 1 },
  });

  // Missing columns keep their values (a trimmed sheet doesn't wipe anything).
  const trimmed = [{ key: "afterlife", name: "The Afterlife (renamed)" }];
  const plan3 = planImport(trimmed, gates);
  checks.push({
    name: "csv — a sheet with fewer columns keeps the rest",
    actual: { name: plan3.changed.afterlife?.name, criteria: JSON.stringify(plan3.changed.afterlife?.criteria) === JSON.stringify(gates.afterlife.criteria) },
    expected: { name: "The Afterlife (renamed)", criteria: true },
  });

  // Columns that only some entries fill: blank cells don't add empty fields or turn "" into null.
  const mixed = { a: { name: "A", note: "", costOverride: { floor: 2, sweet: 5 }, rules: ["Don't run; walk.", "Smile"] }, b: { name: "B", note: "" } };
  const plan5 = planImport(parseCsv(toCsv(toRows(mixed))), mixed);
  checks.push({
    name: "csv — blank cells over missing, null or empty fields are no change",
    actual: { changed: Object.keys(plan5.changed), same: plan5.same },
    expected: { changed: [], same: ["a", "b"] },
  });

  // Lists keyed by id (shops, trends, uniforms) and Excel's semicolon separator.
  const shops = [{ id: "s1", name: "Corner Store", markup: 10, styles: ["genericChic"] }];
  const semi = "id;name;markup;styles[]\r\ns1;Corner Store;20;genericChic\r\n";
  const plan4 = planImport(parseCsv(semi), shops);
  checks.push({
    name: "csv — lists by id, and sheets saved with semicolons",
    actual: { changed: plan4.changed.s1?.markup, styles: plan4.changed.s1?.styles },
    expected: { changed: 20, styles: ["genericChic"] },
  });
  return checks;
}
