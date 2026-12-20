/**
 * main.mjs — module entry point.
 *
 * init  : register world settings (data layer).
 * ready : run pending migrations (GM-only, after auto-backup), then log version.
 *
 * Spec: SC-Module-Architecture-Guide.md §4.2, §4.3, §5.4
 */

import { MODULE_ID, SETTINGS } from "./constants.mjs";
import { DataStore } from "./data/data-store.mjs";
import { setTunablesOverlayProvider } from "./config/tunables.mjs";
import { GMConfigApp } from "./apps/gm-config-app.mjs";
import { runMigrations } from "./data/migrations/index.mjs";
import { buildApi } from "./api.mjs";
import { WardrobeApp } from "./apps/wardrobe-app.mjs";
import { StyleCheckerApp } from "./apps/style-checker-app.mjs";
import { GMDashboardApp } from "./apps/gm-dashboard-app.mjs";
import { injectItemStyleTab } from "./apps/item-style-tab.mjs";
import { registerLiveRefresh } from "./hooks/live-refresh.mjs";
import { registerSceneStyle } from "./hooks/scene-style.mjs";
import { registerTokenScan } from "./hooks/token-scan.mjs";
import { registerConditionDynamics } from "./hooks/condition-dynamics.mjs";
import { registerLookbookChat } from "./hooks/lookbook.mjs";
import { registerTailorRequests } from "./services/tailor-requests.mjs";
import { registerSocket, onSocket, MESSAGE, isPrimaryGM } from "./services/sockets.mjs";
import { recordPublicRead, checkReadReport } from "./services/known-for.mjs";
import { registerChartPartials } from "./apps/components/register.mjs";
import { addTokenTool } from "./compat.mjs";
import { registerDialogPickers } from "./apps/components/picker.mjs";
import { computeActorReads } from "./services/style-reads.mjs";
import { registerIconBaking } from "./services/icon-bake.mjs";
import { registerContentPack, packOffers } from "./services/content-pack-registry.mjs";
import { importedPacks } from "./services/content-pack-io.mjs";
import { API_HOOKS, fireApiHook } from "./api-hooks.mjs";

/** Namespaced console logging so module output is easy to filter. */
const LOG_PREFIX = "Night City: Style Over All |";

Hooks.once("init", () => {
  registerDialogPickers(); // every dropdown in a module dialog is searchable (2026-11-12)
  console.log(`${LOG_PREFIX} init`);

  DataStore.registerSettings();

  // §25 chart library + §19 transparency partials (M9.2) — compiled once,
  // stamped by every app via {{> ncsoa-*}}.
  registerChartPartials();

  // Let getTunables() shadow the defaults with the GM's overlay (Tuning Panel writes
  // it). Guarded inside getTunables — falls back to defaults if settings aren't ready.
  setTunablesOverlayProvider(() => DataStore.get(SETTINGS.TUNABLES));

  // Config App entry in Foundry's Settings → Module Settings (GM tool).
  game.settings.registerMenu(MODULE_ID, "configApp", {
    name: "Night City: Style Over All — Configuration",
    label: "Open Config & Tuning",
    hint: "Tune formula dials and manage the style configs.",
    icon: "fas fa-sliders",
    type: GMConfigApp,
    restricted: true,
  });

  // The public API (M9.4b, api.mjs): the curated stable surface + custom hooks.
  const mod = game.modules.get(MODULE_ID);
  if (mod) mod.api = buildApi();
});

/** A module world setting, or the fallback when settings aren't ready. */
function setting(key, fallback = false) {
  try { return game.settings.get(MODULE_ID, key); } catch { return fallback; }
}

// Scene-control launch points: GM Dashboard (GM-only, guide §6 M3) and the Shop
// browser (everyone — players buy for their own characters, §21.1 M6).
Hooks.on("getSceneControlButtons", (controls) => {
  // v12: array of controls, tools array, onClick. v13: object keyed "tokens", tools object, onChange (compat).
  const add = ({ name, title, icon, onClick }) => addTokenTool(controls, { name, title, icon, onClick });
  if (game.user?.isGM) {
    add({
      name: "ncsoa-gm-dashboard",
      title: "Style Over All — GM Dashboard",
      icon: "fas fa-chess-king",
      button: true,
      onClick: () => GMDashboardApp.open(),
    });
  }
});

// Actor-sheet launch points (guide §6 M3): header buttons that open the full Style
// Checker and the read-only Wardrobe. Character/mook actors only.
/** The style buttons for an actor sheet (shared by V1 header buttons and V2 header controls). */
function styleSheetButtons(actor) {
  if (!actor || (actor.type !== "character" && actor.type !== "mook")) return [];
  const out = [{ label: "Wardrobe", icon: "fas fa-shirt", cls: "ncsoa-wardrobe-btn", onClick: () => WardrobeApp.openForActor(actor) }];
  if (setting(SETTINGS.CLASSIC_STYLE_CHECKER)) out.push({ label: "Style", icon: "fas fa-id-card", cls: "ncsoa-style-btn", onClick: () => StyleCheckerApp.openForActor(actor) });
  return out;
}

// v13 (and any AppV2 actor sheet): header controls, for when Cyberpunk RED moves its sheets to ApplicationV2.
// The click is wired two ways: Foundry's own menu calls `onClick`, while modules that redraw the header
// buttons (pulling them out of the ⋮ menu, restyling them) usually dispatch through the sheet's
// `options.actions` by data-action and never call `onClick`. A per-event mark stops a double open when both fire.
Hooks.on("getHeaderControlsActorSheetV2", (sheet, controls) => {
  for (const b of styleSheetButtons(sheet?.actor ?? sheet?.document)) {
    const actions = sheet?.options?.actions;
    if (actions && !Object.isFrozen(actions) && !(b.cls in actions)) {
      actions[b.cls] = (event) => { if (!event?.ncsoaHandled) b.onClick(); };
    }
    const onClick = (event) => { if (event) event.ncsoaHandled = true; b.onClick(); };
    controls.push({ icon: b.icon, label: b.label, action: b.cls, onClick, visible: true });
  }
});

Hooks.on("getActorSheetHeaderButtons", (sheet, buttons) => {
  const actor = sheet?.actor;
  if (!actor || (actor.type !== "character" && actor.type !== "mook")) return;
  buttons.unshift({
    label: "Wardrobe",
    class: "ncsoa-wardrobe-btn",
    icon: "fas fa-shirt",
    onclick: () => WardrobeApp.openForActor(actor),
  });
  // R3: the Wardrobe is the one style window; the classic Style Checker is parked behind a setting.
  if (setting(SETTINGS.CLASSIC_STYLE_CHECKER)) buttons.unshift({
    label: "Style",
    class: "ncsoa-style-btn",
    icon: "fas fa-id-card",
    onclick: () => StyleCheckerApp.openForActor(actor),
  });
});

// Item Style Tab (guide §6 M4, §8): inject the dropdown-driven styleData authoring
// tab into clothing/cyberware/weapon/armor/gear item sheets — retires the sc.* AE
// workflow. Guarded inside the handler on item type + CPR system being active.
Hooks.on("renderItemSheet", injectItemStyleTab);
// AppV2 item sheets (v13+, once Cyberpunk RED moves): best effort — the tab injection expects CPR's V1 tab markup and
// logs (doesn't break the sheet) if the structure differs.
Hooks.on("renderItemSheetV2", (app, html) => injectItemStyleTab(app, html));

// Live layer (guide §6 M7): item/actor/effect changes re-render open Style windows;
// scene tags (district/gate) author + auto-arm.
registerLiveRefresh();
registerSceneStyle();
registerTokenScan();
registerConditionDynamics();
registerLookbookChat();
registerTailorRequests(); // design pass 2: players' Tailor work waits for the GM

// Design pass 3: one look for every surface, switched by a class on <body> (so chat cards already posted follow too).
Hooks.once("setup", () => {
  let look = "cpr";
  try { look = game.settings.get(MODULE_ID, SETTINGS.ITEM_TAB_LOOK); } catch { /* not registered yet */ }
  document.body.classList.toggle("ncsoa-cpr-look", look !== "nightCity");
  // Content packs on offer in GM Config (2026-12-13): ours first, then whatever add-on modules (clothing drops) register.
  registerContentPack({
    id: "nc2045-public", module: MODULE_ID, file: "content/streets-of-2045.json", name: "Streets of 2045", icon: "fa-city",
    note: "Night City in 2045: 104 factions, 27 districts, 411 venues, 12 brands, shops, trends, uniforms and 15 pieces of clothing, written in our own words. Unofficial fan content for use with Cyberpunk RED.",
  });
  const api = game.modules.get(MODULE_ID)?.api;
  if (api) fireApiHook(API_HOOKS.REGISTER_PACKS, api);
});

/** Tell a GM once when an add-on module offers a content pack this world hasn't imported, or a newer release of one. */
function announceNewPacks() {
  if (!game.user?.isGM) return;
  const key = `ncsoa.packsSeen.${game.world?.id ?? "world"}`;
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(key) ?? "{}") ?? {}; } catch { seen = {}; }
  const fresh = packOffers(importedPacks()).filter((p) => p.module !== MODULE_ID && (!p.imported || p.update) && seen[p.id] !== (p.release ?? "-"));
  if (!fresh.length) return;
  const names = fresh.map((p) => (p.update ? `${p.name} (${p.release})` : p.name)).join(", ");
  ui.notifications?.info(`Style Over All: new content to import: ${names}. GM Config → Config Data → Content packs.`);
  for (const p of fresh) seen[p.id] = p.release ?? "-";
  try { localStorage.setItem(key, JSON.stringify(seen)); } catch { /* private mode */ }
}

Hooks.once("ready", async () => {
  // Socket layer (M7): typed GM→player pushes ride module.<id>.
  registerSocket();
  registerIconBaking(); // garment icons as the items' own images (2026-11-12; primary GM only)
  announceNewPacks();
  onSocket(MESSAGE.GATE_VERDICT, ({ actorName, gateName, status }) => {
    // The whispered chat card is the durable record; this is the live ping.
    const notify = status === "green" ? "info" : status === "yellow" ? "warn" : "error";
    const text = status === "green" ? "gets in" : status === "yellow" ? "gets in, but is noticed" : "is TURNED AWAY";
    ui.notifications?.[notify](`${gateName}: ${actorName} ${text} — verdict card in chat.`);
  });
  // Players can't write Known For tallies on actors they don't own — the
  // primary GM client does it for them (§16.6).
  // A player's public read builds the target's Known For tally. The GM checks the report (the sender owns the
  // reader, isn't building their own reputation, not too often) and works out the archetype itself rather than
  // trusting the client's word.
  const lastCounted = new Map(); // "senderId|targetUuid" → ms
  onSocket(MESSAGE.RECORD_READ, async ({ actorId, actorUuid, scannerId }, msg) => {
    if (!isPrimaryGM()) return;
    const sender = game.users?.get(msg?.senderId);
    let target = null;
    try { target = actorUuid ? fromUuidSync(actorUuid) : null; } catch { target = null; }
    target ??= game.actors?.get(actorId) ?? null;
    const scanner = game.actors?.get(scannerId) ?? null;
    const key = `${sender?.id}|${target?.uuid ?? actorId}`;
    const check = checkReadReport({ sender, scanner, target, lastAt: lastCounted.get(key) ?? null, now: Date.now() });
    if (!check.ok) { console.debug(`${LOG_PREFIX} read report ignored: ${check.reason}`); return; }
    const top = computeActorReads(target, { view: "observed" }).archetypes?.[0];
    if (!top) return;
    lastCounted.set(key, Date.now());
    await recordPublicRead(target, { key: top.key, label: top.label });
  });

  try {
    await runMigrations();
  } catch (e) {
    console.error(`${LOG_PREFIX} migration error:`, e);
    ui.notifications?.error(
      "Night City: Style Over All — migration failed; see console. Your data backup is in the Journals tab."
    );
  }

  const version = game.modules.get(MODULE_ID)?.version ?? "unknown";
  console.log(`${LOG_PREFIX} ready — v${version} (schema v${DataStore.getSchemaVersion()})`);
});
