/**
 * apps/components/library-kinds.mjs — every table the GM can browse and edit in GM Config (2026-11-13).
 *
 * GM 2026-11-12: "a Clothing tab… all clothing, filter it, who's wearing what, what brands exist and what brands we
 * can create. Plus anything else that's in the module that isn't present for the GM to see/edit, and we should be
 * able to import/export." Each kind says how to list its entries (rows, filters, sorts), which fields its editor
 * shows (components/record-editor.mjs) and how to save. Lists draw with templates/partials/library.hbs.
 *
 *   Clothing tab: items (every clothing item, who wears it, quick and bulk edit), brands, shops, trends
 *   Places tab:   venues, districts
 *   Factions tab: types (archetypes: register, tones, telling garments), uniforms (factions themselves keep their editor)
 *   Tuning tab:   tone sources (what styles, materials, patterns, garments and condition lean toward), district kinds
 *
 * Registries (brands, venues, districts) save through custom content, so only the GM's difference from the built-in
 * is stored and a module update never overwrites it. Shops, trends and uniforms are plain lists. Types, tone sources
 * and district kinds live in the tuning overlay.
 */

import { MODULE_ID, SETTINGS, CURRENT_SCHEMA, STYLE_KEYS, VIBE_TAGS, SC_SLOTS, CONDITIONS, GARMENT_PATTERNS, GARMENT_MATERIALS, GARMENT_PRINTS, FITS, FIT_LABELS, FORMALITY_LABELS, BRAND_TIERS, BRAND_RECOGNITION } from "../../constants.mjs";
import { getEngineConfig } from "../../services/engine-config.mjs";
import { getCustomContent, saveEntries, revertEntry, builtInMap, newKeyFor } from "../../services/custom-content.mjs";
import { getShops, setShops, itemCompendiums, WORLD_SOURCE } from "../../services/shops.mjs";
import { getTrends, setTrends } from "../../services/trends.mjs";
import { getUniforms, setUniforms } from "../../services/uniforms.mjs";
import { DataStore } from "../../data/data-store.mjs";
import { getTunables, TUNABLES_DEFAULTS } from "../../config/tunables.mjs";
import { TELLING_GARMENTS } from "../../config/telling-garments.mjs";
import { dualReadStyleData } from "../../data/sc-keys.mjs";
import { updateStyleData } from "../../data/flags.mjs";
import { guessScSlot } from "../../engine/slot-defaults.mjs";
import { guessVibe, guessRegister, districtTone, typeRegister, factionTones } from "../../engine/auto-tone.mjs";
import { SIGNATURE_CHROME } from "../../engine/signature.mjs";
import { formatStyleName } from "../../engine/recommendations.mjs";
import { humanize } from "../../config/style-tab-schema.mjs";
import * as cpr from "../../data/cpr-adapter.mjs";

const cap = (s) => String(s ?? "").replace(/^./, (c) => c.toUpperCase());
const initials = (s) => String(s || "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const lower = (...xs) => xs.filter(Boolean).join(" ").toLowerCase();
const TONES = () => VIBE_TAGS.map((t) => [t, cap(t)]);
const STYLES = () => STYLE_KEYS.map((s) => [s, formatStyleName(s)]);
const DISTRICT_TYPES = ["corpo", "luxury", "mixed", "industrial", "danger", "military", "wasteland"];
const POLICIES = [["banned", "Banned"], ["tolerated", "Tolerated"], ["allowed", "Allowed"], ["preferred", "Welcome"], ["required", "Required"]];
const REGISTERS = () => FORMALITY_LABELS.map((l, i) => [i, l]);
const factionOpts = () => Object.entries(getEngineConfig().factions?.FACTIONS ?? {}).map(([k, f]) => [k, f.label || k]).sort((a, b) => a[1].localeCompare(b[1]));
const districtOpts = () => Object.entries(getEngineConfig().districts ?? {}).map(([k, d]) => [k, d.name || k]).sort((a, b) => a[1].localeCompare(b[1]));
const typeOpts = () => Object.entries(getEngineConfig().factions?.FACTION_ARCHETYPES ?? {}).map(([k, a]) => [k, a.label || k]).sort((a, b) => a[1].localeCompare(b[1]));
const brandOpts = () => Object.entries(getEngineConfig().brands?.BRANDS ?? {}).map(([k, b]) => [k, b.label || k]).sort((a, b) => a[1].localeCompare(b[1]));
const garmentOpts = () => SC_SLOTS.map((g) => [g, humanize(g)]);

// ── the tuning overlay (types, tone sources, district kinds) ─────────────────
const overlay = () => { try { return foundry.utils.deepClone(DataStore.get(SETTINGS.TUNABLES) || {}); } catch { return {}; } };
async function writeOverlay(mutate) {
  const o = overlay();
  mutate(o);
  await DataStore.set(SETTINGS.TUNABLES, o);
}
const ensure = (o, ...keys) => keys.reduce((cur, k) => (cur[k] ??= {}), o);

// ── registry helpers (brands, venues, districts: custom content) ─────────────
function registryStatus(reg, key) {
  const custom = getCustomContent()[reg] ?? {};
  const v = key in custom ? custom[key] : undefined;
  const built = builtInMap(reg)[key];
  if (v === undefined) return { kind: "builtin", stamp: { word: "BUILT-IN", kind: "even", sm: true } };
  if (v === null) return { kind: "hidden", stamp: { word: "HIDDEN", kind: "even", sm: true } };
  if (v?._pack) return { kind: "pack", stamp: { word: "PACK", kind: "cy", sm: true } };
  if (!built) return { kind: "yours", stamp: { word: "YOURS", kind: "ok", sm: true } };
  return { kind: "changed", stamp: { word: "CHANGED", kind: "amber", sm: true } };
}
const REGISTRY_FILTERS = [["all", "All"], ["changed", "Changed"], ["yours", "Yours"], ["pack", "From a pack"], ["builtin", "Built-in"], ["hidden", "Hidden"]];
function registryButtons(reg, key, status, hasBuiltIn) {
  const b = [];
  if (status !== "hidden") b.push({ action: "lib-edit", icon: "fa-pen-to-square", title: "Edit" });
  if (hasBuiltIn && (status === "builtin" || status === "changed" || status === "pack")) b.push({ action: "lib-hide", icon: "fa-eye-slash", title: "Hide in this world" });
  if (status === "hidden") b.push({ action: "lib-revert", icon: "fa-eye", title: "Bring back" });
  else if ((status === "changed" || status === "pack") && hasBuiltIn) b.push({ action: "lib-revert", icon: "fa-rotate-left", title: "Back to the built-in" });
  else if (status === "yours" || status === "pack") b.push({ action: "lib-revert", icon: "fa-trash", title: status === "pack" ? "Remove (it came from a pack)" : "Delete", danger: true });
  return b;
}
function registryKind({ id, reg, map, title, sub, avatar, search, fields, blank, extraFilters = [], sorts = [], selects = [], editTitle }) {
  return {
    id, registry: reg, csv: reg === "sceneGates" ? "gates" : reg,
    filters: [...REGISTRY_FILTERS, ...extraFilters],
    sorts: [["name", "Name"], ...sorts, ["kind", "Built-in, changed, yours"]],
    selects,
    rows() {
      const live = map();
      const custom = getCustomContent()[reg] ?? {};
      const keys = [...new Set([...Object.keys(live), ...Object.keys(custom)])];
      return keys.map((key) => {
        const e = live[key] ?? builtInMap(reg)[key] ?? {};
        const st = registryStatus(reg, key);
        return {
          key, title: title(e, key), sub: sub(e, key), avatar: avatar(e, key), stamp: st.stamp, kind: st.kind, dim: st.kind === "hidden",
          search: lower(title(e, key), search(e, key)), buttons: registryButtons(reg, key, st.kind, !!builtInMap(reg)[key]), builtin: !!builtInMap(reg)[key],
          data: { name: title(e, key), ...(this.rowData?.(e, key) ?? {}) },
        };
      });
    },
    get(key) { return foundry.utils.deepClone(map()[key] ?? builtInMap(reg)[key] ?? null); },
    fields,
    blank,
    editTitle: editTitle ?? ((e, key) => `${key ? "Edit" : "New"}: ${e ? title(e, key ?? "") : ""}`),
    async save(key, next) {
      const live = map();
      const label = next.label ?? next.name ?? "";
      if (!String(label).trim()) { ui.notifications?.warn("It needs a name."); return false; }
      const finalKey = key ?? newKeyFor(reg, label, live);
      await saveEntries(reg, { [finalKey]: next });
      ui.notifications?.info(`Saved ${label}.`);
      return true;
    },
    async hide(key) { await saveEntries(reg, { [key]: null }); },
    async revert(key) { await revertEntry(reg, key); },
  };
}

// ── Clothing: items ───────────────────────────────────────────────────────────
/** Every clothing item in the world: the sidebar's and each actor's. */
export function allClothing() {
  const out = [];
  for (const i of game.items ?? []) if (i.type === "clothing") out.push({ item: i, actor: null });
  for (const a of game.actors ?? []) for (const i of a.items ?? []) if (i.type === "clothing") out.push({ item: i, actor: a });
  return out;
}
const ITEM_FIELDS = [
  { section: "What it is", path: "scSlot", label: "Garment", type: "select", options: garmentOpts, blank: "From the name" },
  { section: "What it is", path: "brand", label: "Brand", type: "select", options: brandOpts, blank: "No brand" },
  { section: "What it is", path: "formality", label: "Dress register", type: "select", options: REGISTERS, numeric: true, blank: "Guess it", hint: "how dressed up it is" },
  { section: "Make and condition", path: "condition", label: "Condition", type: "select", options: () => CONDITIONS.map((c) => [c, cap(c)]), blank: "Pristine" },
  { section: "Make and condition", path: "fit", label: "Fit", type: "select", options: () => FITS.map((f) => [f, FIT_LABELS[f]]), blank: "Not set" },
  { section: "Make and condition", path: "pattern", label: "Pattern", type: "select", options: () => [["none", "Plain"], ...GARMENT_PATTERNS.map((p) => [p, humanize(p)])], blank: "From the name" },
  { section: "Make and condition", path: "print", label: "Print", type: "select", options: () => GARMENT_PRINTS.map((p) => [p, humanize(p)]), blank: "None" },
  { section: "Make and condition", path: "material", label: "Material", type: "select", options: () => [["none", "Plain"], ...GARMENT_MATERIALS.map((p) => [p, humanize(p)])], blank: "From the name" },
  { section: "Make and condition", path: "colors.primary", label: "Main colour", type: "color" },
  { section: "Make and condition", path: "colors.accent", label: "Trim colour", type: "color" },
  { section: "Tone", path: "vibe", label: "Its tones", type: "tones", hint: "leave empty to let the module guess", step: 0.5 },
];
const WORN = { equipped: "Worn", carried: "Carried", owned: "Owned" };

const items = {
  id: "items",
  csv: "items",
  filters: [["all", "All"], ["worn", "Worn"], ["carried", "Carried"], ["sidebar", "In the sidebar"], ["branded", "Branded"], ["guessed", "Nothing set yet"]],
  sorts: [["name", "Name"], ["owner", "Who has it"], ["garment", "Garment"], ["brand", "Brand"]],
  selects: [
    { name: "owner", label: "Anyone", options: () => [["__sidebar", "In the sidebar"], ...[...(game.actors ?? [])].filter((a) => a.items.some((i) => i.type === "clothing")).map((a) => [a.id, a.name]).sort((x, y) => x[1].localeCompare(y[1]))] },
    { name: "garment", label: "Any garment", options: garmentOpts },
    { name: "brand", label: "Any brand", options: brandOpts },
  ],
  bulk: true,
  rows() {
    const B = getEngineConfig().brands?.BRANDS ?? {};
    const T = getTunables().tone ?? {};
    return allClothing().map(({ item, actor }) => {
      const sd = dualReadStyleData(item).styleData ?? {};
      const garment = guessScSlot({ name: item.name, cprType: cpr.getClothingSlot(item), authored: sd.scSlot });
      const brand = sd.brand ?? null;
      const state = cpr.getEquipState(item) ?? "owned";
      const reg = Number.isFinite(sd.formality) ? FORMALITY_LABELS[sd.formality] : (() => { const g = guessRegister({ name: item.name, cprStyle: cpr.getClothingStyle(item), scSlot: garment }, T); return g ? `${FORMALITY_LABELS[g.register]}?` : null; })();
      const g = guessVibe({ name: item.name, description: cpr.getDescriptionText(item) ?? "", cprStyle: cpr.getClothingStyle(item), scSlot: garment, condition: sd.condition, authored: sd }, T);
      const tones = Object.entries(g.authored ? sd.vibe : g.vibe).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([t]) => t);
      const chips = [
        garment && { text: humanize(garment) },
        brand && { text: B[brand]?.label ?? brand, kind: "yes" },
        sd.condition && sd.condition !== "pristine" && { text: cap(sd.condition), kind: sd.condition === "bloodied" ? "no" : "amb" },
        reg && { text: reg, title: reg.endsWith("?") ? "Guessed register" : "Set register" },
        ...tones.map((t) => ({ text: t, kind: g.authored ? "tone" : "tone guessed", title: g.authored ? "Set tone" : "Guessed tone" })),
      ].filter(Boolean);
      const nothingSet = !sd.scSlot && !brand && !Number.isFinite(sd.formality) && !(sd.vibe && Object.keys(sd.vibe).length);
      const where = actor ? actor.name : "In the sidebar";
      return {
        key: item.uuid, title: item.name, sub: `${where}${actor ? ` · ${WORN[state] ?? state}` : ""}`,
        avatar: { img: item.img }, chips, kind: "item",
        search: lower(item.name, where, garment, B[brand]?.label, sd.condition, ...tones),
        selectable: true,
        buttons: [{ action: "lib-edit", icon: "fa-pen-to-square", title: "Quick edit" }, { action: "lib-sheet", icon: "fa-up-right-from-square", title: "Open its sheet" }],
        data: {
          name: item.name, owner: actor ? actor.id : "__sidebar", ownerName: actor ? actor.name : "~", garment: garment ?? "", brand: brand ?? "",
          f_worn: state === "equipped" && actor ? 1 : 0, f_carried: state === "carried" ? 1 : 0, f_sidebar: actor ? 0 : 1, f_branded: brand ? 1 : 0, f_guessed: nothingSet ? 1 : 0,
        },
      };
    });
  },
  rowFilter: { worn: "f_worn", carried: "f_carried", sidebar: "f_sidebar", branded: "f_branded", guessed: "f_guessed" },
  async getAsync(uuid) { const it = await fromUuid(uuid); return it ? foundry.utils.deepClone(dualReadStyleData(it).styleData ?? {}) : null; },
  fields: ITEM_FIELDS,
  editTitle: (e, key, item) => `Quick edit: ${item?.name ?? "item"}`,
  async save(uuid, next) {
    const item = await fromUuid(uuid);
    if (!item) return false;
    await updateStyleData(item, stamp(clean(next)));
    return true;
  },
  /** Bulk: only the fields the GM changed, onto each item. */
  async saveMany(uuids, edits) {
    let n = 0;
    for (const uuid of uuids) {
      const item = await fromUuid(uuid);
      if (!item) continue;
      const sd = foundry.utils.deepClone(dualReadStyleData(item).styleData ?? {});
      for (const [p, v] of Object.entries(edits)) foundry.utils.setProperty(sd, p, v);
      await updateStyleData(item, stamp(clean(sd)));
      n++;
    }
    ui.notifications?.info(`Updated ${n} piece(s).`);
    return true;
  },
};
/** Mark a write as the GM's, as the item Style tab does (schema, source). */
const stamp = (sd) => ({ ...sd, schema: CURRENT_SCHEMA, _source: sd._source || "manual" });
/** Drop nulls and empty objects (a cleared field on an item means "not set"). */
function clean(o) {
  if (Array.isArray(o)) return o;
  if (!o || typeof o !== "object") return o;
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (v === null || v === undefined || v === "") continue;
    const c = v && typeof v === "object" && !Array.isArray(v) ? clean(v) : v;
    if (c && typeof c === "object" && !Array.isArray(c) && !Object.keys(c).length) continue;
    out[k] = c;
  }
  return out;
}

/** Who wears what: every actor with clothing on, and the pieces. */
export function wearers() {
  return [...(game.actors ?? [])]
    .map((a) => ({ id: a.id, name: a.name, img: a.img, pieces: a.items.filter((i) => i.type === "clothing" && cpr.getEquipState(i) === "equipped").map((i) => ({ uuid: i.uuid, name: i.name, img: i.img })) }))
    .filter((a) => a.pieces.length)
    .sort((x, y) => x.name.localeCompare(y.name));
}

// ── Clothing: brands ──────────────────────────────────────────────────────────
const BRAND_FIELDS = [
  { section: "The brand", path: "label", label: "Name", type: "text" },
  { section: "The brand", path: "tier", label: "Price tier", type: "select", options: () => BRAND_TIERS.map((t) => [t, humanize(t)]), blank: "Not set" },
  { section: "The brand", path: "recognition", label: "How known", type: "select", options: () => BRAND_RECOGNITION.map((t) => [t, cap(t)]), blank: "Not set" },
  { section: "The brand", path: "motto", label: "Motto", type: "text" },
  { section: "The brand", path: "lore", label: "About", type: "textarea" },
  { section: "The brand", path: "signaturePieces", label: "Signature pieces", type: "lines" },
  { section: "How it reads", path: "vibe", label: "Tones", type: "tones", step: 1 },
  { section: "How it reads", path: "styleAffinity", label: "Styles it pushes", type: "styles", step: 1 },
  { section: "How it reads", path: "heatProfile", label: "Heat", type: "number", hint: "how much attention it draws (0 quiet, 10 loud)" },
  { section: "Who and where", path: "districtAffinity", label: "Districts it belongs in", type: "keymap", options: districtOpts },
  { section: "Who and where", path: "factionAffinity", label: "Factions that wear it", type: "keymap", options: factionOpts },
  { section: "Who and where", path: "archetypeSignal", label: "Types it signals", type: "keymap", options: typeOpts },
  { section: "Fakes", path: "counterfeit.exists", label: "Knock-offs exist", type: "bool" },
  { section: "Fakes", path: "counterfeit.replicaTiers", label: "Kinds of fake", type: "multi", options: [["streetKnockoff", "Street knock-off"], ["premiumReplica", "Premium replica"]] },
];
const brands = registryKind({
  id: "brands", reg: "brands", map: () => getEngineConfig().brands?.BRANDS ?? {},
  title: (b, k) => b.label || k,
  sub: (b) => [humanize(b.tier ?? ""), b.motto].filter(Boolean).join(" · "),
  avatar: (b, k) => ({ initials: initials(b.label || k) }),
  search: (b) => lower(b.tier, b.motto, b.lore, ...(b.signaturePieces ?? [])),
  fields: BRAND_FIELDS,
  blank: () => ({ label: "", tier: "street", recognition: "niche", vibe: {}, styleAffinity: {}, heatProfile: 2 }),
  sorts: [["tier", "Price tier"]],
});
brands.rowData = (b) => ({ tier: String(BRAND_TIERS.indexOf(b.tier)).padStart(2, "0") });
const brandRows = brands.rows;
brands.rows = function () {
  // How many pieces carry each brand.
  const count = {};
  for (const { item } of allClothing()) { const k = dualReadStyleData(item).styleData?.brand; if (k) count[k] = (count[k] ?? 0) + 1; }
  return brandRows.call(this).map((r) => ({ ...r, chips: [...(r.chips ?? []), { text: `${count[r.key] ?? 0} piece${count[r.key] === 1 ? "" : "s"}` }] }));
};

// ── Clothing: shops and trends (plain lists) ─────────────────────────────────
function listKind({ id, csv, get, set, title, sub, avatar, search, fields, blank, filters = [["all", "All"]], rowFilter = {}, rowData = () => ({}), extraButtons = [] }) {
  return {
    id, csv, filters, rowFilter, sorts: [["name", "Name"]], selects: [],
    rows() {
      return (get() ?? []).map((e) => ({
        key: e.id, title: title(e), sub: sub(e), avatar: avatar(e), kind: e._pack ? "pack" : "yours",
        stamp: e._pack ? { word: "PACK", kind: "cy", sm: true } : null,
        search: lower(title(e), search(e)),
        buttons: [...extraButtons, { action: "lib-edit", icon: "fa-pen-to-square", title: "Edit" }, { action: "lib-delete", icon: "fa-trash", title: "Delete", danger: true }],
        data: { name: title(e), ...rowData(e) },
      }));
    },
    get(key) { return foundry.utils.deepClone((get() ?? []).find((e) => e.id === key) ?? null); },
    fields, blank,
    editTitle: (e, key) => `${key ? "Edit" : "New"}: ${e ? title(e) : ""}`,
    async save(key, next) {
      if (!String(next.name ?? "").trim()) { ui.notifications?.warn("It needs a name."); return false; }
      const list = foundry.utils.deepClone(get() ?? []);
      const id = key ?? foundry.utils.randomID();
      const i = list.findIndex((e) => e.id === id);
      const entry = { ...next, id };
      if (i >= 0) list[i] = entry; else list.push(entry);
      await set(list);
      ui.notifications?.info(`Saved ${next.name}.`);
      return true;
    },
    async remove(key) { await set((get() ?? []).filter((e) => e.id !== key)); },
  };
}
// A shop here is a recipe: what to put on the shelves of a Cyberpunk RED shop (a container set to Shop), or in a
// roll table for any shop module. The module has no shop window of its own (2026-12-13).
const sourceOpts = () => [[WORLD_SOURCE, "This world's items"], ...itemCompendiums()];
const shops = listKind({
  id: "shops", csv: "shops", get: getShops, set: setShops,
  title: (s) => s.name || "Shop",
  sub: (s) => [s.priceModifier && s.priceModifier !== 1 ? `prices ×${s.priceModifier}` : null, s.stock?.count ? `${s.stock.count} at random` : null, s.note].filter(Boolean).join(" · "),
  avatar: () => ({ icon: "fa-store" }), search: (s) => lower(s.note, ...(s.stock?.query?.styles ?? []), ...(s.stock?.query?.brands ?? [])),
  extraButtons: [
    { action: "lib-stock", icon: "fa-cart-flatbed", title: "Stock a Cyberpunk RED shop" },
    { action: "lib-table", icon: "fa-dice", title: "Make a roll table" },
  ],
  fields: [
    { section: "The shop", path: "name", label: "Name", type: "text" },
    { section: "The shop", path: "note", label: "Note", type: "textarea" },
    { section: "The shop", path: "priceModifier", label: "Price ×", type: "number", step: 0.05, hint: "1 = list price" },
    { section: "The shop", path: "stock.count", label: "How many", type: "number", hint: "empty = everything that matches; a number = that many at random" },
    { section: "Where from", path: "stock.query.sources", label: "Items from", type: "multi", options: sourceOpts, hint: "empty = this world's items" },
    { section: "What it sells", path: "stock.query.brands", label: "Brands", type: "multi", options: brandOpts },
    { section: "What it sells", path: "stock.query.slots", label: "Garments", type: "multi", options: garmentOpts },
    { section: "What it sells", path: "stock.query.styles", label: "Styles", type: "multi", options: STYLES },
    { section: "What it sells", path: "stock.query.types", label: "Item types", type: "multi", options: [["clothing", "Clothing"], ["weapon", "Weapons"], ["armor", "Armour"], ["cyberware", "Cyberware"], ["gear", "Gear"], ["ammo", "Ammo"]] },
    { section: "What it sells", path: "stock.query.priceMin", label: "Cheapest", type: "number" },
    { section: "What it sells", path: "stock.query.priceMax", label: "Dearest", type: "number" },
    { section: "What it sells", path: "stock.query.nameContains", label: "Name contains", type: "text" },
  ],
  blank: () => ({ name: "", note: "", priceModifier: 1, stock: { count: null, manual: [], query: { sources: [WORLD_SOURCE], types: ["clothing"], styles: [], brands: [], slots: [], priceMin: null, priceMax: null, nameContains: "" } } }),
});
const trends = listKind({
  id: "trends", csv: "trends", get: getTrends, set: setTrends,
  title: (t) => t.name || "Trend", sub: (t) => `${t.active ? "On now" : "Off"}${t.note ? ` · ${t.note}` : ""}`,
  avatar: (t) => ({ icon: t.active ? "fa-fire" : "fa-snowflake" }), search: (t) => lower(t.note),
  filters: [["all", "All"], ["on", "On now"]], rowFilter: { on: "f_on" }, rowData: (t) => ({ f_on: t.active ? 1 : 0 }),
  fields: [
    { section: "The trend", path: "name", label: "Name", type: "text" },
    { section: "The trend", path: "note", label: "What's happening", type: "textarea" },
    { section: "The trend", path: "active", label: "On now", type: "bool" },
    { section: "Prices", path: "styles", label: "Price × by style", type: "styles", step: 0.05, hint: "1.25 = a quarter dearer; empty = no change" },
  ],
  blank: () => ({ name: "", note: "", active: false, styles: {} }),
});

// ── Places: venues and districts ──────────────────────────────────────────────
const VENUE_FIELDS = [
  { section: "The place", path: "name", label: "Name", type: "text" },
  { section: "The place", path: "district", label: "District", type: "select", options: districtOpts, blank: "Anywhere" },
  { section: "The place", path: "description", label: "Description", type: "textarea" },
  { section: "The place", path: "icon", label: "Icon", type: "text", hint: "a Font Awesome name, e.g. fa-martini-glass" },
  { section: "The crowd", path: "criteria.likesVibe", label: "Tones they like", type: "multi", options: TONES },
  { section: "The crowd", path: "criteria.dislikesVibe", label: "Tones they notice", type: "multi", options: TONES, hint: "noticed, never refused" },
  { section: "Dress code", path: "criteria.formality", label: "Dress register", type: "select", options: REGISTERS, numeric: true, blank: "Any" },
  { section: "Dress code", path: "criteria.requiredStyles", label: "Must wear", type: "multi", options: STYLES },
  { section: "Dress code", path: "criteria.bannedStyles", label: "Turned away for", type: "multi", options: STYLES },
  { section: "Dress code", path: "criteria.minStyleScore", label: "Style at least", type: "number" },
  { section: "Dress code", path: "criteria.maxStyleScore", label: "Style at most", type: "number" },
  { section: "Dress code", path: "criteria.minTier", label: "Grade at least (1–6)", type: "number", min: 1, max: 6 },
  { section: "Dress code", path: "criteria.dressCode", label: "Dress code note", type: "text" },
  { section: "Weapons and chrome", path: "criteria.visibleWeaponsPolicy", label: "Visible weapons", type: "select", options: POLICIES, blank: "No rule" },
  { section: "Weapons and chrome", path: "criteria.concealedWeaponsPolicy", label: "Hidden weapons", type: "select", options: POLICIES, blank: "No rule" },
  { section: "Weapons and chrome", path: "criteria.visibleChromePolicy", label: "Visible chrome", type: "select", options: POLICIES, blank: "No rule" },
  { section: "Weapons and chrome", path: "criteria.minVisibleChrome", label: "Chrome at least", type: "number" },
  { section: "Weapons and chrome", path: "criteria.maxVisibleChrome", label: "Chrome at most", type: "number" },
  { section: "Who gets in", path: "criteria.hostileFactions", label: "Unwelcome factions", type: "multi", options: factionOpts },
  { section: "Who gets in", path: "criteria.hostileTypes", label: "Unwelcome types", type: "multi", options: typeOpts },
  { section: "Who gets in", path: "criteria.factionCheck", label: "Must read as", type: "select", options: factionOpts, blank: "Anyone" },
  { section: "Who gets in", path: "criteria.minCool", label: "COOL at least", type: "number" },
  { section: "Who gets in", path: "criteria.minRep", label: "Rep at least", type: "number" },
  { section: "Who gets in", path: "criteria.maxRep", label: "Rep at most", type: "number" },
  { section: "Who gets in", path: "criteria.minGrooming", label: "Grooming at least", type: "number" },
  { section: "Who gets in", path: "criteria.minWS", label: "Wardrobe & Style at least", type: "number" },
  { section: "Who gets in", path: "criteria.notes", label: "Notes for the GM", type: "textarea" },
];
const venues = registryKind({
  id: "venues", reg: "gates", map: () => getEngineConfig().sceneGates?.gates ?? {},
  title: (g, k) => g.name || k,
  sub: (g) => [getEngineConfig().districts?.[g.district]?.name ?? (g.district ? humanize(g.district) : "Anywhere"), g.criteria?.formality != null ? FORMALITY_LABELS[g.criteria.formality] : null, g.criteria?.tasteFrom ? `taste from its ${g.criteria.tasteFrom === "district" ? "district" : "built-in"}` : null].filter(Boolean).join(" · "),
  avatar: (g) => ({ icon: g.icon || "fa-door-open" }),
  search: (g) => lower(g.description, g.district, getEngineConfig().districts?.[g.district]?.name, ...(g.criteria?.likesVibe ?? [])),
  fields: VENUE_FIELDS,
  blank: () => ({ name: "", icon: "fa-door-open", description: "", district: null, criteria: { likesVibe: [], dislikesVibe: [] } }),
  sorts: [["district", "District"]],
  selects: [{ name: "district", label: "Any district", options: districtOpts }],
});
venues.rowData = (g) => ({ district: g.district ?? "" });
venues.registry = "gates";
const venueSave = venues.save;
venues.save = function (key, next) {
  // A borrowed taste (from the district or the built-in) becomes the venue's own when the GM saves it.
  if (next.criteria) delete next.criteria.tasteFrom;
  return venueSave.call(this, key, next);
};
const venueGet = venues.get;
venues.get = (key) => venueGet(key);

const DISTRICT_FIELDS = [
  { section: "The district", path: "name", label: "Name", type: "text" },
  { section: "The district", path: "type", label: "Kind of place", type: "select", options: () => DISTRICT_TYPES.map((t) => [t, cap(t)]), blank: "Not set" },
  { section: "The district", path: "securityCode", label: "Security code", type: "text" },
  { section: "The district", path: "streetRules", label: "Street rules", type: "textarea" },
  { section: "The street's taste", path: "register", label: "Usual register", type: "select", options: REGISTERS, numeric: true, blank: "From its kind" },
  { section: "The street's taste", path: "tone.likes", label: "Tones it likes", type: "multi", options: TONES, hint: "empty = from its kind" },
  { section: "The street's taste", path: "tone.dislikes", label: "Tones it doesn't", type: "multi", options: TONES },
  { section: "The street's taste", path: "modifiers", label: "Styles (points)", type: "styles", step: 5 },
  { section: "The street's taste", path: "palette", label: "Street colours", type: "colors" },
  { section: "Who runs it", path: "factions.controlling", label: "Runs it", type: "multi", options: factionOpts },
  { section: "Who runs it", path: "factions.friendly", label: "Welcome", type: "multi", options: factionOpts },
  { section: "Who runs it", path: "factions.hostile", label: "Unwelcome", type: "multi", options: factionOpts },
  { section: "Words", path: "flavorText.good", label: "When you fit", type: "textarea" },
  { section: "Words", path: "flavorText.bad", label: "When you don't", type: "textarea" },
];
const districts = registryKind({
  id: "districts", reg: "districts", map: () => getEngineConfig().districts ?? {},
  title: (d, k) => d.name || humanize(k),
  sub: (d) => { const t = districtTone(d, getTunables().tone ?? {}); return [cap(d.type ?? ""), FORMALITY_LABELS[t.register], t.likes.length ? `likes ${t.likes.join(", ")}` : null].filter(Boolean).join(" · "); },
  avatar: (d, k) => ({ initials: initials(d.name || k), color: d.palette?.[0] }),
  search: (d) => lower(d.type, d.streetRules, ...(d.factions?.controlling ?? [])),
  fields: DISTRICT_FIELDS,
  blank: () => ({ name: "", type: "mixed", modifiers: {}, factions: { controlling: [], friendly: [], hostile: [] } }),
  sorts: [["dtype", "Kind of place"]],
  selects: [{ name: "dtype", label: "Any kind", options: () => DISTRICT_TYPES.map((t) => [t, cap(t)]) }],
});
districts.rowData = (d) => ({ dtype: d.type ?? "" });

// ── Factions tab: types and uniforms ──────────────────────────────────────────
const CHROME_PROFILES = ["hidden_chrome", "visible_chrome", "fashionware", "bioware", "borgware", "display_chrome", "combat_chrome"];
const TYPE_DEF_FIELDS = [
  { section: "The type", path: "label", label: "Name", type: "text" },
  { section: "The type", path: "parent", label: "Family", type: "select", options: () => [...new Set(Object.values(getEngineConfig().factions?.FACTION_ARCHETYPES ?? {}).map((a) => a.parent).filter(Boolean))].sort().map((f) => [f, humanize(f)]), blank: "None" },
  { section: "The type", path: "description", label: "Description", type: "textarea" },
  { section: "How they dress", path: "register", label: "Dresses", type: "select", options: REGISTERS, numeric: true, blank: "Like its family", hint: "the register this type usually wears" },
  { section: "How they dress", path: "tones", label: "Tones they wear", type: "multi", options: TONES, hint: "empty = its family's" },
  { section: "How they dress", path: "telling", label: "Telling garments", type: "multi", options: garmentOpts, hint: "pieces that give this type away" },
  { section: "How they dress", path: "styleProfile", label: "Style mix (shares)", type: "styles", step: 0.05, hint: "0.5 = half the outfit" },
  { section: "How they dress", path: "antiStyles", label: "Styles they avoid (penalty)", type: "styles", step: 5, hint: "negative numbers, e.g. -25" },
  { section: "Chrome, spend, kit", path: "chromeProfile", label: "Chrome they show", type: "select", options: () => CHROME_PROFILES.map((c) => [c, humanize(c)]), blank: "Not set" },
  { section: "Chrome, spend, kit", path: "chromeWeight", label: "How much chrome (0–1)", type: "number", step: 0.05 },
  { section: "Chrome, spend, kit", path: "costExpectation.floor", label: "Outfit spend, at least", type: "number" },
  { section: "Chrome, spend, kit", path: "costExpectation.sweet", label: "Outfit spend, typical", type: "number" },
  { section: "Chrome, spend, kit", path: "costExpectation.ceiling", label: "Outfit spend, at most", type: "number" },
  { section: "Chrome, spend, kit", path: "armorTolerance", label: "Armour (− avoids, + wears)", type: "number" },
];
/** Split an edited type into its definition (custom content) and how it dresses (tuning overlay). */
const DRESS_KEYS = ["register", "tones", "telling"];
const types = {
  id: "types", csv: "types", registry: "archetypes",
  filters: [["all", "All"], ["family", "Families"], ["type", "Types"], ["changed", "Changed"], ["yours", "Yours"], ["hidden", "Hidden"]],
  rowFilter: { family: "f_family", type: "f_type", changed: "f_changed", yours: "f_yours", hidden: "f_hidden" },
  sorts: [["name", "Name"], ["family", "Family"]],
  selects: [],
  rows() {
    const A = getEngineConfig().factions?.FACTION_ARCHETYPES ?? {};
    const T = getTunables();
    const O = overlay();
    const custom = getCustomContent().archetypes ?? {};
    const built = builtInMap("archetypes");
    const fams = [...new Set(Object.values(A).map((a) => a.parent).filter(Boolean))].sort();
    const famRows = fams.map((f) => {
      const reg = typeRegister(f, null, T.tone);
      const tones = T.tone?.familyTones?.[f] ?? [];
      const changed = O.tone?.typeRegister?.[f] !== undefined || O.tone?.familyTones?.[f] !== undefined;
      return {
        key: `family:${f}`, title: `${humanize(f)} (family)`, sub: "Every type in this family, unless the type says otherwise",
        avatar: { icon: "fa-people-group" }, kind: "family",
        chips: [{ text: FORMALITY_LABELS[reg] }, ...tones.map((t) => ({ text: t, kind: "tone" }))],
        stamp: changed ? { word: "CHANGED", kind: "amber", sm: true } : null,
        search: lower(f, "family", ...tones),
        buttons: [{ action: "lib-edit", icon: "fa-pen-to-square", title: "Edit" }, ...(changed ? [{ action: "lib-revert", icon: "fa-rotate-left", title: "Back to the default" }] : [])],
        data: { name: `${f} 0`, family: f, f_family: 1, f_type: 0, f_changed: changed ? 1 : 0, f_yours: 0, f_hidden: 0 },
      };
    });
    const keys = [...new Set([...Object.keys(A), ...Object.keys(custom)])];
    const typeRows = keys.map((k) => {
      const a = A[k] ?? built[k] ?? {};
      const hidden = custom[k] === null;
      const yours = !built[k];
      const reg = typeRegister(k, a.parent, T.tone);
      const tones = T.tone?.familyTones?.[k] ?? T.tone?.familyTones?.[a.parent] ?? [];
      const tell = T.types?.telling?.[k] ?? TELLING_GARMENTS[k] ?? [];
      const dressChanged = O.tone?.typeRegister?.[k] !== undefined || O.tone?.familyTones?.[k] !== undefined || O.types?.telling?.[k] !== undefined;
      const defChanged = k in custom && !hidden && !yours;
      const changed = dressChanged || defChanged;
      const buttons = [];
      if (!hidden) buttons.push({ action: "lib-edit", icon: "fa-pen-to-square", title: "Edit" });
      if (!yours && !hidden) buttons.push({ action: "lib-hide", icon: "fa-eye-slash", title: "Hide in this world" });
      if (hidden) buttons.push({ action: "lib-revert", icon: "fa-eye", title: "Bring back" });
      else if (yours) buttons.push({ action: "lib-revert", icon: "fa-trash", title: custom[k]?._pack ? "Remove (it came from a pack)" : "Delete", danger: true });
      else if (changed) buttons.push({ action: "lib-revert", icon: "fa-rotate-left", title: "Back to the built-in" });
      return {
        key: k, title: a.label || humanize(k), sub: `${humanize(a.parent ?? "")}${tell.length ? ` · telling: ${tell.slice(0, 4).map(humanize).join(", ")}` : ""}`,
        avatar: { initials: initials(a.label || k) }, kind: hidden ? "hidden" : yours ? "yours" : "type", builtin: !yours, dim: hidden,
        chips: [{ text: FORMALITY_LABELS[reg] }, ...tones.map((t) => ({ text: t, kind: "tone" }))],
        stamp: hidden ? { word: "HIDDEN", kind: "even", sm: true } : yours ? (custom[k]?._pack ? { word: "PACK", kind: "cy", sm: true } : { word: "YOURS", kind: "ok", sm: true }) : changed ? { word: "CHANGED", kind: "amber", sm: true } : null,
        search: lower(a.label, a.parent, a.description, ...tones, ...tell),
        buttons,
        data: { name: `${a.parent ?? ""} 1 ${a.label ?? k}`, family: a.parent ?? "", f_family: 0, f_type: hidden ? 0 : 1, f_changed: changed ? 1 : 0, f_yours: yours ? 1 : 0, f_hidden: hidden ? 1 : 0 },
      };
    });
    return [...famRows, ...typeRows];
  },
  get(key) {
    const T = getTunables();
    if (key.startsWith("family:")) {
      const f = key.slice(7);
      return { label: humanize(f), register: T.tone?.typeRegister?.[f] ?? null, tones: T.tone?.familyTones?.[f] ?? [] };
    }
    const a = foundry.utils.deepClone(getEngineConfig().factions?.FACTION_ARCHETYPES?.[key] ?? builtInMap("archetypes")[key] ?? {});
    return {
      ...a,
      register: T.tone?.typeRegister?.[key] ?? null,
      tones: T.tone?.familyTones?.[key] ?? null,
      telling: T.types?.telling?.[key] ?? TELLING_GARMENTS[key] ?? [],
    };
  },
  blank: () => ({ label: "", parent: null, description: "", styleProfile: {}, antiStyles: {}, chromeProfile: "hidden_chrome", chromeWeight: 0.1, costExpectation: { floor: 100, sweet: 500, ceiling: null }, armorTolerance: 0, register: null, tones: [], telling: [] }),
  fieldsFor(key) {
    if (key?.startsWith("family:")) {
      return [
        { path: "register", label: "Dresses", type: "select", options: REGISTERS, numeric: true, blank: "Street", hint: "the register this family usually wears" },
        { path: "tones", label: "Tones they wear", type: "multi", options: TONES, hint: "a faction of this family leaning these tones is a weak sign" },
      ];
    }
    return TYPE_DEF_FIELDS;
  },
  editTitle: (e, key) => (key ? `${key.startsWith("family:") ? "Family" : "Type"}: ${e?.label ?? key}` : "New type"),
  async save(key, next) {
    const fam = key?.startsWith("family:");
    if (!fam && !String(next.label ?? "").trim()) { ui.notifications?.warn("A type needs a name."); return false; }
    const k = fam ? key.slice(7) : key ?? newKeyFor("archetypes", next.label, getEngineConfig().factions?.FACTION_ARCHETYPES ?? {});
    if (!fam) {
      // The definition: everything but how it dresses.
      const def = Object.fromEntries(Object.entries(next).filter(([f]) => !DRESS_KEYS.includes(f)));
      await saveEntries("archetypes", { [k]: def });
    }
    await writeOverlay((o) => {
      const tone = ensure(o, "tone");
      tone.typeRegister ??= {};
      tone.familyTones ??= {};
      if (next.register == null) delete tone.typeRegister[k]; else tone.typeRegister[k] = next.register;
      const t = next.tones ?? [];
      if (!fam && !t.length) delete tone.familyTones[k]; else tone.familyTones[k] = t;
      if (!fam) {
        const ty = ensure(o, "types");
        ty.telling ??= {};
        const def = TELLING_GARMENTS[k] ?? [];
        if (JSON.stringify(next.telling ?? []) === JSON.stringify(def)) delete ty.telling[k]; else ty.telling[k] = next.telling ?? [];
      }
    });
    ui.notifications?.info(`Saved ${next.label ?? k}.`);
    return true;
  },
  async hide(key) { await saveEntries("archetypes", { [key]: null }); },
  async revert(key) {
    const fam = key.startsWith("family:");
    const k = fam ? key.slice(7) : key;
    if (!fam && k in (getCustomContent().archetypes ?? {})) await revertEntry("archetypes", k);
    await writeOverlay((o) => {
      delete o.tone?.typeRegister?.[k];
      delete o.tone?.familyTones?.[k];
      delete o.types?.telling?.[k];
    });
  },
};

const uniforms = listKind({
  id: "uniforms", csv: "uniforms", get: getUniforms, set: setUniforms,
  title: (u) => u.name || "Uniform", sub: (u) => [u.group?.key ? (getEngineConfig().factions?.FACTIONS?.[u.group.key]?.label ?? humanize(u.group.key)) : null, u.note].filter(Boolean).join(" · "),
  avatar: () => ({ icon: "fa-shirt" }), search: (u) => lower(u.note, u.group?.key),
  fields: [
    { section: "The uniform", path: "name", label: "Name", type: "text" },
    { section: "The uniform", path: "note", label: "Note", type: "textarea" },
    { section: "The uniform", path: "group.type", label: "Worn by", type: "select", options: [["faction", "A faction"], ["archetype", "A type"]], blank: "Nobody in particular" },
    { section: "The uniform", path: "group.key", label: "Which", type: "select", options: () => [...factionOpts(), ...typeOpts()], blank: "None" },
    { section: "What makes it", path: "soft.styles", label: "Styles (share)", type: "styles", step: 0.1, hint: "0.6 = most of the outfit" },
    { section: "What makes it", path: "soft.chrome", label: "Chrome on show", type: "multi", options: () => SIGNATURE_CHROME.map((c) => [c, humanize(c)]) },
    { section: "What makes it", path: "soft.factionGear", label: "Gear marked as", type: "multi", options: factionOpts },
    { section: "What makes it", path: "soft.minPieces", label: "Pieces needed", type: "number", min: 1 },
  ],
  blank: () => ({ name: "", note: "", group: { type: "faction", key: null }, hard: { items: [] }, soft: { styles: {}, chrome: [], factionGear: [], minPieces: 2 } }),
});

// ── Tuning: tone sources and district kinds ───────────────────────────────────
const TONE_TABLES = [
  ["styleVibe", "Style", (k) => formatStyleName(k), () => STYLE_KEYS],
  ["materialVibe", "Material", humanize, () => GARMENT_MATERIALS],
  ["patternVibe", "Pattern", humanize, () => GARMENT_PATTERNS],
  ["garmentVibe", "Garment", humanize, () => SC_SLOTS],
  ["conditionVibe", "Condition", cap, () => CONDITIONS.filter((c) => c !== "pristine")],
];
const toneSources = {
  id: "toneSources", csv: null,
  filters: [["all", "All"], ...TONE_TABLES.map(([t, l]) => [t, l]), ["changed", "Changed"]],
  rowFilter: Object.fromEntries([...TONE_TABLES.map(([t]) => [t, `f_${t}`]), ["changed", "f_changed"]]),
  sorts: [["name", "Name"]], selects: [],
  rows() {
    const T = getTunables().tone ?? {};
    const O = overlay().tone ?? {};
    const out = [];
    for (const [table, label, name, keys] of TONE_TABLES) {
      for (const k of keys()) {
        const m = T[table]?.[k] ?? {};
        const reg = table === "styleVibe" ? T.styleRegister?.[k] : undefined;
        const changed = O[table]?.[k] !== undefined || (table === "styleVibe" && O.styleRegister?.[k] !== undefined);
        const tones = Object.entries(m).filter(([, n]) => n > 0);
        out.push({
          key: `${table}:${k}`, title: `${label}: ${name(k)}`, sub: tones.length ? tones.map(([t, n]) => `${t} ${n}`).join(" · ") : "No lean",
          avatar: { icon: { styleVibe: "fa-palette", materialVibe: "fa-layer-group", patternVibe: "fa-shapes", garmentVibe: "fa-shirt", conditionVibe: "fa-droplet" }[table] },
          chips: reg != null ? [{ text: FORMALITY_LABELS[reg] }] : [], kind: table,
          stamp: changed ? { word: "CHANGED", kind: "amber", sm: true } : null,
          search: lower(label, name(k), ...tones.map(([t]) => t)),
          buttons: [{ action: "lib-edit", icon: "fa-pen-to-square", title: "Edit" }, ...(changed ? [{ action: "lib-revert", icon: "fa-rotate-left", title: "Back to the default" }] : [])],
          data: { name: `${label} ${name(k)}`, ...Object.fromEntries(TONE_TABLES.map(([t]) => [`f_${t}`, t === table ? 1 : 0])), f_changed: changed ? 1 : 0 },
        });
      }
    }
    return out;
  },
  get(key) {
    const [table, k] = key.split(":");
    const T = getTunables().tone ?? {};
    return { vibe: { ...(T[table]?.[k] ?? {}) }, register: table === "styleVibe" ? T.styleRegister?.[k] ?? null : undefined };
  },
  fieldsFor(key) {
    const [table] = key.split(":");
    return [
      { path: "vibe", label: "Leans toward", type: "tones", step: 0.5, hint: "points one piece adds (0.5 a hint, 1 clear, 2 strong)" },
      ...(table === "styleVibe" ? [{ path: "register", label: "Dress register", type: "select", options: REGISTERS, numeric: true, blank: "No opinion" }] : []),
    ];
  },
  editTitle: (e, key) => { const [table, k] = key.split(":"); const t = TONE_TABLES.find(([x]) => x === table); return `Tone guess: ${t?.[1] ?? table} · ${t ? t[2](k) : k}`; },
  other: false,
  async save(key, next) {
    const [table, k] = key.split(":");
    await writeOverlay((o) => {
      const tone = ensure(o, "tone");
      // Every tone is written (0 for the ones taken away), so a default lean can be removed through the overlay merge.
      const full = Object.fromEntries(VIBE_TAGS.map((t) => [t, next.vibe?.[t] ?? 0]));
      ensure(tone, table)[k] = full;
      if (table === "styleVibe") {
        tone.styleRegister ??= {};
        if (next.register == null) { if (TUNABLES_DEFAULTS.tone?.styleRegister?.[k] != null) tone.styleRegister[k] = null; else delete tone.styleRegister[k]; } else tone.styleRegister[k] = next.register;
      }
    });
    return true;
  },
  async revert(key) {
    const [table, k] = key.split(":");
    await writeOverlay((o) => { delete o.tone?.[table]?.[k]; if (table === "styleVibe") delete o.tone?.styleRegister?.[k]; });
  },
};

const districtKinds = {
  id: "districtKinds", csv: null, filters: [["all", "All"]], sorts: [["name", "Name"]], selects: [],
  rows() {
    const T = getTunables().tone?.districtTypes ?? {};
    const O = overlay().tone?.districtTypes ?? {};
    return DISTRICT_TYPES.map((t) => {
      const d = T[t] ?? {};
      const changed = O[t] !== undefined;
      return {
        key: t, title: cap(t), sub: [d.likes?.length ? `likes ${d.likes.join(", ")}` : null, d.dislikes?.length ? `not ${d.dislikes.join(", ")}` : null].filter(Boolean).join(" · ") || "No taste",
        avatar: { icon: "fa-city" }, chips: [{ text: FORMALITY_LABELS[d.register ?? 2] }], kind: "kind",
        stamp: changed ? { word: "CHANGED", kind: "amber", sm: true } : null, search: lower(t, ...(d.likes ?? []), ...(d.dislikes ?? [])),
        buttons: [{ action: "lib-edit", icon: "fa-pen-to-square", title: "Edit" }, ...(changed ? [{ action: "lib-revert", icon: "fa-rotate-left", title: "Back to the default" }] : [])],
        data: { name: t },
      };
    });
  },
  get(key) { const d = getTunables().tone?.districtTypes?.[key] ?? {}; return { register: d.register ?? 2, likes: d.likes ?? [], dislikes: d.dislikes ?? [] }; },
  fieldsFor() {
    return [
      { path: "register", label: "Usual register", type: "select", options: REGISTERS, numeric: true, blank: false },
      { path: "likes", label: "Tones it likes", type: "multi", options: TONES },
      { path: "dislikes", label: "Tones it doesn't", type: "multi", options: TONES },
    ];
  },
  editTitle: (e, key) => `Districts that are ${key}`,
  other: false,
  async save(key, next) { await writeOverlay((o) => { ensure(o, "tone", "districtTypes")[key] = { register: next.register ?? 2, likes: next.likes ?? [], dislikes: next.dislikes ?? [] }; }); return true; },
  async revert(key) { await writeOverlay((o) => { delete o.tone?.districtTypes?.[key]; }); },
};

/** Every kind, by id. */
export const LIBRARY = { items, brands, shops, trends, venues, districts, types, uniforms, toneSources, districtKinds };

/** Field list for one entry (kinds whose fields depend on the entry use fieldsFor). */
export const fieldsOf = (kind, key) => (kind.fieldsFor ? kind.fieldsFor(key) : kind.fields);

void factionTones; void MODULE_ID; void TONES;
