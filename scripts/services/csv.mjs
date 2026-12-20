/**
 * services/csv.mjs — factions, districts, venues, brands, shops, trends and uniforms as spreadsheets (2026-11-12, the
 * GM: "if those along with everything else could be imported/exported in a csv").
 *
 * One row per entry, one column per field. Nested fields use dot paths (`criteria.minStyleScore`); a list of plain
 * values is one cell split by semicolons, its header ending `[]` (`criteria.bannedStyles[]` → "gangColors; bohemian");
 * anything more complex (a list of objects) is JSON, its header ending `{}`. A leading `_` marks a read-only column
 * (`_status`: built-in / edited / homebrew / pack) that import ignores. Excel-safe: UTF-8 BOM, CRLF, RFC 4180 quoting.
 *
 * Import never touches what a row doesn't change: each row is laid over the entry as it reads now, and only rows that
 * come out different are written (through custom-content's saveEntries, which stores just the difference).
 *
 * Pure: no Foundry globals. Node-gated (checks/csv.mjs).
 */

const isPlain = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isEmptyDeep = (v) => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length) || (isPlain(v) && Object.values(v).every(isEmptyDeep));

/** Flatten one entry to { header: cell } (cells are strings, numbers or booleans). */
export function flattenEntry(entry, prefix = "", out = {}) {
  for (const [k, v] of Object.entries(entry ?? {})) {
    if (k.startsWith("_")) continue; // bookkeeping (_pack, _src handled by the caller)
    const path = prefix ? `${prefix}.${k}` : k;
    if (isPlain(v)) {
      if (!Object.keys(v).length) out[`${path}{}`] = "{}";
      else flattenEntry(v, path, out);
    } else if (Array.isArray(v)) {
      // Plain values join with "; " — unless one of them holds a ";" itself (a sentence), then the list is JSON.
      if (v.every((x) => x === null || ["number", "boolean"].includes(typeof x) || (typeof x === "string" && !x.includes(";")))) out[`${path}[]`] = v.join("; ");
      else out[`${path}{}`] = JSON.stringify(v);
    } else out[path] = v ?? "";
  }
  return out;
}

const cellValue = (raw) => {
  const s = String(raw ?? "").trim();
  if (s === "") return null;
  if (/^(true|false)$/i.test(s)) return s.toLowerCase() === "true";
  if (/^-?\d+(\.\d+)?$/.test(s) && !/^0\d/.test(s)) return Number(s);
  return s;
};

/** One row (header → cell) back to an entry. Empty cells are null; `[]` cells are lists; `{}` cells are JSON. */
export function unflattenRow(row) {
  const out = {};
  const filled = new Set();
  for (const [header, raw] of Object.entries(row)) {
    if (!header || header.startsWith("_") || header === "key" || header === "id") continue;
    let path = header;
    let value;
    if (header.endsWith("[]")) {
      path = header.slice(0, -2);
      value = String(raw ?? "").split(";").map((x) => cellValue(x)).filter((x) => x !== null);
    } else if (header.endsWith("{}")) {
      path = header.slice(0, -2);
      const s = String(raw ?? "").trim();
      try { value = s ? JSON.parse(s) : null; } catch { throw new Error(`Column ${header}: that cell isn't valid JSON.`); }
    } else value = cellValue(raw);
    // One field can have two columns (a list as "x[]" in some rows, as JSON "x{}" in others): a filled cell wins.
    if (isEmptyDeep(value) && filled.has(path)) continue;
    if (!isEmptyDeep(value)) filled.add(path);
    const parts = path.split(".");
    let o = out;
    for (const p of parts.slice(0, -1)) o = (o[p] = isPlain(o[p]) ? o[p] : {});
    o[parts[parts.length - 1]] = value;
  }
  return out;
}

/** Lay a row's entry over the entry as it reads now: columns the sheet has win; columns it lacks keep their value. */
export function layOver(current, patch) {
  const out = isPlain(current) ? { ...current } : {};
  for (const [k, v] of Object.entries(patch)) {
    // Empty either way is no change: a blank cell for a field this entry never had (another row gave the sheet that
    // column), a blank cell over "", a group of blank cells over a missing or null object.
    if (isEmptyDeep(v) && isEmptyDeep(out[k])) continue;
    out[k] = isPlain(v) && isPlain(out[k]) ? layOver(out[k], v) : v;
  }
  return out;
}

const FIRST = ["key", "id", "_status", "name", "label", "district", "tier", "icon", "description"];
const order = (headers) => [...headers].sort((a, b) => {
  const ia = FIRST.indexOf(a); const ib = FIRST.indexOf(b);
  if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  const da = a.split(".").length; const db = b.split(".").length;
  return da - db || a.localeCompare(b);
});

/**
 * Rows for a keyed registry ({ key: entry }) or a list ([{ id, … }]).
 * @param {object|object[]} data
 * @param {(key: string) => string} [statusOf]  fills the read-only `_status` column
 */
export function toRows(data, statusOf = null) {
  const list = Array.isArray(data);
  const rows = (list ? data : Object.entries(data ?? {}).map(([key, e]) => ({ key, ...e }))).map((e) => {
    const { key, id, ...rest } = e;
    return { ...(list ? { id } : { key }), ...(statusOf ? { _status: statusOf(list ? id : key) ?? "" } : {}), ...flattenEntry(rest) };
  });
  return { rows, headers: order(new Set(rows.flatMap((r) => Object.keys(r)))) };
}

const q = (v) => { const s = String(v ?? ""); return /[",\r\n;]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/** Rows → CSV text (UTF-8 BOM, CRLF). */
export function toCsv({ rows, headers }) {
  return "﻿" + [headers.map(q).join(","), ...rows.map((r) => headers.map((h) => q(r[h])).join(","))].join("\r\n") + "\r\n";
}

/** CSV text → array of { header: cell }. Handles quotes, doubled quotes, CRLF/LF, a BOM, commas or semicolons. */
export function parseCsv(text) {
  const src = String(text ?? "").replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  // Excel in some locales saves with ";" between cells: use it when the header has no commas.
  const sep = !firstLine.includes(",") && firstLine.includes(";") ? ";" : ",";
  const records = [];
  let row = []; let cell = ""; let inQ = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQ) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') inQ = false;
      else cell += c;
    } else if (c === '"') inQ = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x !== "")) records.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); if (row.some((x) => x !== "")) records.push(row); }
  if (!records.length) return [];
  const headers = records[0].map((h) => h.trim());
  return records.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""])));
}

/**
 * What an import would do to a keyed registry (or a list): new entries, changed entries, unchanged rows, problems.
 * @param {object[]} rows      parseCsv output
 * @param {object|object[]} current  the registry as it reads now ({ key: entry }) or the list ([{ id, … }])
 * @returns {{ added: object, changed: object, same: string[], errors: string[] }}  added/changed: key → full entry
 */
export function planImport(rows, current) {
  const list = Array.isArray(current);
  const idCol = list ? "id" : "key";
  const now = list ? Object.fromEntries((current ?? []).map((e) => [e.id, e])) : (current ?? {});
  const added = {}; const changed = {}; const same = []; const errors = [];
  rows.forEach((row, i) => {
    const key = String(row[idCol] ?? "").trim();
    if (!key) { errors.push(`Row ${i + 2}: no ${idCol}.`); return; }
    let patch;
    try { patch = unflattenRow(row); } catch (e) { errors.push(`Row ${i + 2} (${key}): ${e.message}`); return; }
    const before = now[key];
    if (!before) {
      if (!patch.name && !patch.label) { errors.push(`Row ${i + 2} (${key}): a new entry needs a name or label.`); return; }
      added[key] = list ? { id: key, ...patch } : patch;
      return;
    }
    const { id: _id, ...beforeRest } = before;
    const after = layOver(beforeRest, patch);
    if (JSON.stringify(sortDeep(after)) === JSON.stringify(sortDeep(beforeRest))) same.push(key);
    else changed[key] = list ? { id: key, ...after } : after;
  });
  return { added, changed, same, errors };
}

function sortDeep(v) {
  if (Array.isArray(v)) return v.map(sortDeep);
  if (isPlain(v)) return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortDeep(v[k])]));
  return v ?? null;
}
