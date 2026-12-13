/**
 * compat.mjs — one place for the Foundry v12 ↔ v13 differences (R5, 2026-11-11).
 *
 * The module is verified on v12 and prepared for v13 (Cyberpunk RED isn't on v13 yet). v13 moved several globals
 * into namespaces (renderTemplate, loadTemplates, FilePicker, TextEditor, saveDataToFile), renamed hooks
 * (renderChatMessage → renderChatMessageHTML), changed scene controls to objects, made the Token HUD an AppV2 that
 * passes an HTMLElement, and tracks AppV2 windows outside ui.windows. Everything here resolves at CALL time, so the
 * same build runs on both. Leaf module: no imports.
 */

/** Foundry's major version (12, 13, …). */
export const generation = () => globalThis.game?.release?.generation ?? 12;
export const isV13 = () => generation() >= 13;

const ns = (path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), globalThis);

/** renderTemplate (v13: foundry.applications.handlebars.renderTemplate). */
export const renderTpl = (path, data) => (ns("foundry.applications.handlebars.renderTemplate") ?? globalThis.renderTemplate)(path, data);
/** loadTemplates (v13: foundry.applications.handlebars.loadTemplates). */
export const loadTpls = (paths) => (ns("foundry.applications.handlebars.loadTemplates") ?? globalThis.loadTemplates)(paths);
/** The FilePicker class (v13: foundry.applications.apps.FilePicker.implementation). */
// v12 declares FilePicker as a top-level class, which isn't a property of globalThis: reach it by name (2026-11-12).
// eslint-disable-next-line no-undef
export const filePicker = () => ns("foundry.applications.apps.FilePicker.implementation") ?? globalThis.FilePicker ?? (typeof FilePicker !== "undefined" ? FilePicker : undefined);
/** The TextEditor class (v13: foundry.applications.ux.TextEditor.implementation). */
export const textEditor = () => ns("foundry.applications.ux.TextEditor.implementation") ?? globalThis.TextEditor;
/** saveDataToFile (v13: foundry.utils.saveDataToFile). */
export const saveFile = (data, type, filename) => (ns("foundry.utils.saveDataToFile") ?? globalThis.saveDataToFile)(data, type, filename);

/** jQuery-or-element → jQuery (v12 hooks pass jQuery, v13 AppV2 hooks pass HTMLElement). */
export const toJQ = (html) => (globalThis.jQuery && html instanceof globalThis.jQuery ? html : globalThis.$(html));

/** Every open application window: V1 (ui.windows) and V2 (foundry.applications.instances). */
export function openWindows() {
  const v1 = Object.values(globalThis.ui?.windows ?? {});
  const v2 = [...(ns("foundry.applications.instances")?.values?.() ?? [])];
  return [...new Set([...v1, ...v2])];
}
/** A stable key for a window (V1 appId, V2 id). */
export const appKey = (app) => app?.appId ?? app?.id;

/**
 * Run a handler on rendered chat messages, on v12 (renderChatMessage) and v13 (renderChatMessageHTML). Both hooks
 * may fire on v13 during its deprecation window, so the handler gets each message element once.
 * @param {(message, $html) => void} handler
 */
let chatHandlerSeq = 0;
export function onChatMessageRender(handler) {
  // One mark per handler: a shared mark let the first feature to bind a message block every other feature's buttons.
  const key = `ncsoaBound${++chatHandlerSeq}`;
  const once = (message, html) => {
    const $html = toJQ(html);
    const el = $html[0];
    if (!el || el.dataset[key]) return;
    el.dataset[key] = "1";
    handler(message, $html);
  };
  Hooks.on("renderChatMessageHTML", once);
  Hooks.on("renderChatMessage", once);
}

/**
 * Add a button to the token scene controls on v12 (array of controls, tools array, onClick) and v13 (object of
 * controls keyed "tokens", tools object, onChange + order).
 * @param {object} controls  the getSceneControlButtons argument
 * @param {{name, title, icon, onClick}} tool
 */
export function addTokenTool(controls, { name, title, icon, onClick }) {
  const tokens = Array.isArray(controls)
    ? controls.find((c) => c.name === "token" || c.name === "tokens")
    : controls?.tokens ?? controls?.token;
  const tools = tokens?.tools;
  if (!tools) return;
  const tool = { name, title, icon, button: true, visible: true, onClick, onChange: () => onClick() };
  if (Array.isArray(tools)) tools.push(tool);
  else tools[name] = { ...tool, order: Object.keys(tools).length };
}

/** Escape text for HTML (names typed by GMs and players go into dialog markup). */
/**
 * A roll-table result pointing at a document (v12: type 1/2 + documentCollection/documentId + text; v13: type
 * "document" + documentUuid + name). range is [low, high].
 */
export function documentTableResult(doc, range) {
  if (isV13()) return { type: "document", documentUuid: doc.uuid, name: doc.name, img: doc.img, range, weight: 1, drawn: false };
  const types = globalThis.CONST?.TABLE_RESULT_TYPES ?? { DOCUMENT: 1, COMPENDIUM: 2 };
  return {
    type: doc.pack ? types.COMPENDIUM : types.DOCUMENT, documentCollection: doc.pack || doc.documentName || "Item",
    documentId: doc.id, text: doc.name, img: doc.img, range, weight: 1, drawn: false,
  };
}

export function esc(value) {
  const s = String(value ?? "");
  const f = ns("foundry.utils.escapeHTML");
  return f ? f(s) : s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
