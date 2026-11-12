/**
 * apps/components/record-editor.mjs — one editor dialog for every table the GM can change (2026-11-13).
 *
 * A table describes its fields; this draws the form, reads it back and hands the result to the table's save. Field
 * types: text, textarea, number, select, multi (several of a list), bool, tones (a points box per tone), styles (a
 * box per CPR style), keymap (pick a key, give it a number: district or faction affinities), colors, lines (one per
 * line). Anything an entry holds that no field covers shows in "Other fields" as JSON, so nothing is out of reach.
 *
 * Bulk mode (many clothing items at once): only selects are shown, each starting at "Leave as is".
 *
 * Paths are dot paths ("criteria.minRep"). A cleared field is written as null, which also clears a built-in's value
 * (custom content stores the difference from the built-in).
 */

import { NCSOA_DIALOG } from "./register.mjs";
import { enhancePickers } from "./picker.mjs";
import { VIBE_TAGS, STYLE_KEYS } from "../../constants.mjs";
import { formatStyleName } from "../../engine/recommendations.mjs";

const KEEP = "__keep";
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const cap = (s) => String(s).replace(/^./, (c) => c.toUpperCase());
export const getPath = (o, p) => p.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);
export function setPath(o, p, v) {
  const ks = p.split(".");
  let cur = o;
  for (let i = 0; i < ks.length - 1; i++) {
    if (cur[ks[i]] == null || typeof cur[ks[i]] !== "object") cur[ks[i]] = {};
    cur = cur[ks[i]];
  }
  cur[ks[ks.length - 1]] = v;
}
const optList = (f) => (typeof f.options === "function" ? f.options() : f.options ?? []).map((o) => (Array.isArray(o) ? o : [o, cap(o)]));

/** The paths a field list covers (top-level keys too), so "Other fields" can show the rest. */
function coveredTops(fields) {
  return new Set(fields.map((f) => f.path.split(".")[0]));
}
function coveredPaths(fields) {
  return new Set(fields.map((f) => f.path));
}
/** What the entry holds that the fields don't: top-level keys not covered, plus uncovered keys inside covered objects. */
function leftovers(value, fields) {
  const out = {};
  const tops = coveredTops(fields);
  const paths = coveredPaths(fields);
  for (const [k, v] of Object.entries(value ?? {})) {
    if (k.startsWith("_")) continue; // bookkeeping (_pack, _src, _source…) stays as it is
    if (!tops.has(k)) { out[k] = v; continue; }
    if (paths.has(k)) continue;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const inner = Object.fromEntries(Object.entries(v).filter(([ik]) => !paths.has(`${k}.${ik}`) && ![...paths].some((p) => p.startsWith(`${k}.${ik}.`))));
      if (Object.keys(inner).length) out[k] = inner;
    }
  }
  return out;
}

function fieldHtml(f, value, bulk) {
  const v = getPath(value, f.path);
  const id = `rec-${f.path.replace(/\W/g, "-")}`;
  const hint = f.hint ? `<small>${esc(f.hint)}</small>` : "";
  const label = `<label for="${id}">${esc(f.label)}${hint}</label>`;
  const row = (control, cls = "") => `<div class="rec-row ${cls}" data-path="${esc(f.path)}">${label}<div class="rec-ctl">${control}</div></div>`;
  switch (f.type) {
    case "text":
      return row(`<input id="${id}" type="text" name="${esc(f.path)}" value="${esc(v ?? "")}" placeholder="${esc(f.placeholder ?? "")}" />`);
    case "textarea":
      return row(`<textarea id="${id}" name="${esc(f.path)}" rows="${f.rows ?? 3}" placeholder="${esc(f.placeholder ?? "")}">${esc(v ?? "")}</textarea>`, "wide");
    case "lines":
      return row(`<textarea id="${id}" name="${esc(f.path)}" rows="${f.rows ?? 3}" placeholder="One per line">${esc((Array.isArray(v) ? v : []).join("\n"))}</textarea>`, "wide");
    case "number":
      return row(`<input id="${id}" type="number" name="${esc(f.path)}" value="${v ?? ""}" ${f.min != null ? `min="${f.min}"` : ""} ${f.max != null ? `max="${f.max}"` : ""} step="${f.step ?? "any"}" placeholder="${esc(f.placeholder ?? "")}" />`);
    case "bool":
      return row(`<input id="${id}" type="checkbox" name="${esc(f.path)}" ${v ? "checked" : ""} />`);
    case "select": {
      const opts = optList(f);
      const keep = bulk ? `<option value="${KEEP}" selected>Leave as is</option>` : "";
      const blank = f.blank !== false ? `<option value="" ${!bulk && (v == null || v === "") ? "selected" : ""}>${esc(f.blank ?? "None")}</option>` : "";
      const o = opts.map(([k, l]) => `<option value="${esc(k)}" ${!bulk && String(v) === String(k) ? "selected" : ""}>${esc(l)}</option>`).join("");
      return row(`<select id="${id}" name="${esc(f.path)}" ${opts.length > 8 ? `data-search="Find…"` : ""}>${keep}${blank}${o}</select>`);
    }
    case "multi": {
      const have = new Set(Array.isArray(v) ? v.map(String) : []);
      const o = optList(f).map(([k, l]) => `<option value="${esc(k)}" ${have.has(String(k)) ? "selected" : ""}>${esc(l)}</option>`).join("");
      return row(`<select id="${id}" name="${esc(f.path)}" multiple data-search="${esc(f.searchLabel ?? "Pick…")}">${o}</select>`);
    }
    case "tones":
    case "styles": {
      const keys = f.type === "tones" ? VIBE_TAGS : STYLE_KEYS;
      const name = (k) => (f.type === "tones" ? cap(k) : formatStyleName(k));
      const cells = keys.map((k) => `<span class="rec-cell"><i>${esc(name(k))}</i><input type="number" name="${esc(f.path)}:${k}" value="${v?.[k] ?? ""}" step="${f.step ?? "any"}" placeholder="–" /></span>`).join("");
      return `<div class="rec-row wide" data-path="${esc(f.path)}">${label}<div class="rec-grid">${cells}</div></div>`;
    }
    case "keymap": {
      const opts = optList(f);
      const entries = Object.entries(v ?? {});
      const rows = [...entries, ...Array.from({ length: f.spare ?? 3 }, () => ["", ""])].map(([k, n], i) => `<span class="rec-kv">
        <select name="${esc(f.path)}:k:${i}" data-search="Find…"><option value="">—</option>${opts.map(([ok, ol]) => `<option value="${esc(ok)}" ${String(ok) === String(k) ? "selected" : ""}>${esc(ol)}</option>`).join("")}</select>
        <input type="number" name="${esc(f.path)}:v:${i}" value="${n ?? ""}" step="${f.step ?? "any"}" /></span>`).join("");
      return `<div class="rec-row wide" data-path="${esc(f.path)}">${label}<div class="rec-kvs" data-count="${entries.length + (f.spare ?? 3)}">${rows}</div></div>`;
    }
    case "colors": {
      const list = Array.isArray(v) ? v : [];
      const n = f.count ?? 4;
      const cells = Array.from({ length: n }, (_, i) => `<span class="rec-color"><input type="checkbox" name="${esc(f.path)}:on:${i}" ${list[i] ? "checked" : ""} title="Use this colour" /><input type="color" name="${esc(f.path)}:c:${i}" value="${esc(list[i] ?? "#808080")}" /></span>`).join("");
      return row(`<div class="rec-colors">${cells}</div>`);
    }
    case "color":
      return row(`<span class="rec-color"><input type="checkbox" name="${esc(f.path)}:on" ${v ? "checked" : ""} title="Set a colour" /><input type="color" name="${esc(f.path)}" value="${esc(v ?? "#808080")}" /></span>`);
    default:
      return "";
  }
}

/** Read one field back. Returns { set: true, value } or { set: false } (bulk: left as is). */
function readField(f, form, fd, bulk) {
  const p = f.path;
  const num = (raw) => (raw === null || raw === "" ? null : Number.isFinite(Number(raw)) ? Number(raw) : null);
  switch (f.type) {
    case "text": { const s = String(fd.get(p) ?? "").trim(); return { set: true, value: s || null }; }
    case "textarea": { const s = String(fd.get(p) ?? "").trim(); return { set: true, value: s || null }; }
    case "lines": { const a = String(fd.get(p) ?? "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean); return { set: true, value: a }; }
    case "number": return { set: true, value: num(fd.get(p)) };
    case "bool": return { set: true, value: !!fd.get(p) };
    case "select": {
      const raw = fd.get(p);
      if (bulk && raw === KEEP) return { set: false };
      if (raw === "" || raw == null) return { set: true, value: null };
      return { set: true, value: f.numeric ? Number(raw) : String(raw) };
    }
    case "multi": return { set: true, value: fd.getAll(p).map(String) };
    case "tones":
    case "styles": {
      const keys = f.type === "tones" ? VIBE_TAGS : STYLE_KEYS;
      const m = {};
      for (const k of keys) {
        const n = num(fd.get(`${p}:${k}`));
        if (n != null && (n !== 0 || f.keepZeros)) m[k] = n;
      }
      return { set: true, value: Object.keys(m).length ? m : f.emptyAs !== undefined ? f.emptyAs : null };
    }
    case "keymap": {
      const m = {};
      const count = Number(form.querySelector(`[data-path="${CSS.escape(p)}"] .rec-kvs`)?.dataset.count ?? 0);
      for (let i = 0; i < count; i++) {
        const k = String(fd.get(`${p}:k:${i}`) ?? "");
        const n = num(fd.get(`${p}:v:${i}`));
        if (k && n != null && n !== 0) m[k] = n;
      }
      return { set: true, value: Object.keys(m).length ? m : null };
    }
    case "colors": {
      const n = f.count ?? 4;
      const a = [];
      for (let i = 0; i < n; i++) if (fd.get(`${p}:on:${i}`)) a.push(String(fd.get(`${p}:c:${i}`)));
      return { set: true, value: a.length ? a : null };
    }
    case "color": return { set: true, value: fd.get(`${p}:on`) ? String(fd.get(p)) : null };
    default: return { set: false };
  }
}

/**
 * Open the editor.
 * @param {object} p
 * @param {string} p.title
 * @param {object[]} p.fields   [{ path, label, type, hint?, options?, blank?, numeric?, section?, … }]
 * @param {object} [p.value]    the entry as it reads now
 * @param {boolean} [p.bulk]    many at once: selects only, "Leave as is" by default
 * @param {boolean} [p.other]   show "Other fields" (JSON) for what the fields don't cover (default true, not in bulk)
 * @param {string} [p.intro]    a line above the form
 * @param {(next: object, edits: object) => Promise<boolean|void>} p.onSave  next = value with the edits; edits = only
 *        what the form set (bulk: only fields not left as is). Return false to keep the dialog open.
 */
export async function openRecordEditor({ title, fields, value = {}, bulk = false, other = true, intro = "", width = 600, height = "auto", onSave }) {
  const shown = bulk ? fields.filter((f) => f.type === "select" || f.bulk) : fields;
  const sections = [];
  for (const f of shown) {
    const name = f.section ?? "";
    let s = sections.find((x) => x.name === name);
    if (!s) sections.push((s = { name, items: [] }));
    s.items.push(f);
  }
  const rest = !bulk && other ? leftovers(value, fields) : {};
  const body = sections.map((s, i) => `${s.name ? `<details class="soa-cut soa-fold rec-sec" ${i === 0 || s.open ? "open" : ""}><summary>${esc(s.name)}</summary><div class="fb">` : `<div class="rec-sec plain">`}
      ${s.items.map((f) => fieldHtml(f, value, bulk)).join("")}
    ${s.name ? "</div></details>" : "</div>"}`).join("");
  const otherHtml = !bulk && other && Object.keys(rest).length
    ? `<details class="soa-cut soa-fold rec-sec"><summary>Other fields <span class="meta">as JSON, for anything above doesn't cover</span></summary><div class="fb"><textarea name="__other" rows="8" class="rec-json">${esc(JSON.stringify(rest, null, 2))}</textarea></div></details>`
    : "";
  const content = `<form class="ncsoa ncsoa-rec" autocomplete="off">${intro ? `<p class="rec-intro">${esc(intro)}</p>` : ""}${body}${otherHtml}</form>`;

  return new Promise((resolve) => {
    const dlg = new Dialog({
      title,
      content,
      buttons: {
        save: {
          icon: '<i class="fas fa-floppy-disk"></i>', label: bulk ? "Apply to all" : "Save",
          callback: async (html) => {
            const form = html[0]?.querySelector?.("form.ncsoa-rec") ?? html.find("form")[0];
            const fd = new FormData(form);
            const next = foundry.utils.deepClone(value ?? {});
            const edits = {};
            for (const f of shown) {
              const r = readField(f, form, fd, bulk);
              if (!r.set) continue;
              setPath(next, f.path, r.value);
              edits[f.path] = r.value;
            }
            if (fd.has("__other")) {
              let extra;
              try { extra = JSON.parse(String(fd.get("__other") || "{}")); } catch (e) {
                ui.notifications?.error(`Other fields: that isn't valid JSON (${e.message}). Nothing was saved.`);
                resolve(false);
                return;
              }
              for (const [k, v] of Object.entries(extra ?? {})) {
                if (next[k] && typeof next[k] === "object" && !Array.isArray(next[k]) && v && typeof v === "object" && !Array.isArray(v)) next[k] = { ...next[k], ...v };
                else next[k] = v;
              }
              for (const k of Object.keys(rest)) if (!(k in (extra ?? {}))) next[k] = null; // removed in the JSON box
            }
            const ok = await onSave?.(next, edits);
            resolve(ok !== false);
          },
        },
        cancel: { icon: '<i class="fas fa-xmark"></i>', label: "Cancel", callback: () => resolve(false) },
      },
      default: "save",
      close: () => resolve(false),
      render: (html) => {
        html.find("form.ncsoa-rec").on("submit", (e) => e.preventDefault());
        enhancePickers(html);
      },
    }, { ...NCSOA_DIALOG, classes: [...NCSOA_DIALOG.classes, "ncsoa-rec-dialog"], width, height, resizable: true });
    dlg.render(true);
  });
}
