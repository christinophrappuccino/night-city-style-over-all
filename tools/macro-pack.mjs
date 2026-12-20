/**
 * macro-pack.mjs — turn packs-src/<pack>/*.js macro sources into Macro documents (2026-12-13, the macros compendium).
 *
 * A source is the macro's own script, readable and editable as code, headed by metadata lines:
 *   //@ id: ncsoaMcWardrobe1     (16 letters/digits; never change a released one: hotbars point at it)
 *   //@ name: Wardrobe
 *   //@ icon: coat               (a garment icon from icons/garments-detailed; tools/make-macro-icons.mjs colours it)
 *   //@ tint: player             (player | gm: the colours below)
 * The //@ lines are dropped; everything else (comments included) becomes the macro's command.
 * Pure: no Foundry, no file writes. Used by tools/build-packs.mjs and the gate (checks/macros.mjs).
 */

/** Macro icon colours: the garment icon's placeholder colours swapped for these (services/icon-color.mjs). */
export const MACRO_TINTS = {
  player: { primary: "#00b4d8", accent: "#ffed4e" },
  gm: { primary: "#ff7a1a", accent: "#ffed4e" },
};

/** Where a macro's coloured icon lives: icons/macros/<source file name>.svg. */
export const macroIconPath = (file) => `icons/macros/${String(file).replace(/\.js$/, "")}.svg`;

export const MACRO_ID_RE = /^[a-zA-Z0-9]{16}$/;
const META_RE = /^\/\/@\s*(\w+)\s*:\s*(.*?)\s*$/;

/** One source text → a Macro document (with the compendium `_key`). */
export function macroDocFromSource(text, file = "macro.js") {
  const meta = {};
  const body = [];
  for (const line of String(text).replace(/\r\n/g, "\n").split("\n")) {
    const m = line.match(META_RE);
    if (m) meta[m[1]] = m[2];
    else body.push(line);
  }
  const command = body.join("\n").trim() + "\n";
  meta.tint ??= "player";
  return {
    _id: meta.id,
    _key: `!macros!${meta.id}`,
    name: meta.name,
    type: "script",
    scope: "global",
    img: meta.icon ? `modules/night-city-style-over-all/${macroIconPath(file)}` : meta.img || "icons/svg/dice-target.svg",
    command,
    folder: null,
    sort: 0,
    flags: { "night-city-style-over-all": { source: file, icon: meta.icon ?? null, tint: meta.tint } },
    ownership: { default: 0 },
  };
}

/** Problems with a set of macro documents: ids, names, duplicate ids, commands that don't parse. */
export function validateMacroDocs(docs) {
  const errors = [];
  const ids = new Set();
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  for (const d of docs) {
    const at = d.flags?.["night-city-style-over-all"]?.source ?? d.name;
    if (!MACRO_ID_RE.test(d._id ?? "")) errors.push(`${at}: bad id "${d._id}"`);
    if (!d.name) errors.push(`${at}: no name`);
    const f = d.flags?.["night-city-style-over-all"] ?? {};
    if (f.icon && !MACRO_TINTS[f.tint]) errors.push(`${at}: unknown tint "${f.tint}"`);
    if (ids.has(d._id)) errors.push(`${at}: duplicate id ${d._id}`);
    ids.add(d._id);
    // Foundry runs a script macro as the body of an async function: parse it the same way (nothing runs).
    try { new AsyncFunction("speaker", "actor", "token", "character", "scope", d.command); }
    catch (e) { errors.push(`${at}: ${e.message}`); }
  }
  return errors;
}
