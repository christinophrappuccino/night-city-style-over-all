/**
 * data-store.mjs — settings-backed config store (facade).
 *
 * World settings are the SOURCE OF TRUTH (guide §3 D3, §5.4). Every config blob is
 * stored as an envelope `{ schema, data }` under its SETTINGS key. Callers use
 * get()/set() for the data and never touch game.settings directly.
 *
 * No CPR data paths are read here — that is cpr-adapter.mjs's job only.
 *
 * Spec: SC-Module-Architecture-Guide.md §4.2, §5.1, §5.3, §5.4
 */

import { MODULE_ID, SETTINGS } from "../constants.mjs";
import { CONFIGS } from "../config/index.mjs";

/**
 * Switching garment icons off (either setting) puts every item's original image back (GM 2026-12-19). Runs on the
 * primary GM's client only, like the baking; every other client just sees the item updates.
 */
async function putOriginalIconsBack() {
  const { isPrimaryGM } = await import("../services/sockets.mjs");
  if (!isPrimaryGM()) return;
  const { unbakeAll } = await import("../services/icon-bake.mjs");
  const n = await unbakeAll();
  if (n) ui.notifications?.info(`Clothing icons: ${n} put back to the original image.`);
}

export const DataStore = {
  moduleId: MODULE_ID,

  /**
   * Register every module setting. Call once on `init`. Idempotent per session
   * (Foundry throws if a key is registered twice, so only call from the init hook).
   */
  registerSettings() {
    // Schema version — hidden, advanced by the migration runner.
    game.settings.register(MODULE_ID, SETTINGS.SCHEMA_VERSION, {
      scope: "world",
      config: false,
      type: Number,
      default: 0,
    });

    // Config blobs — hidden objects, defaulting to the verbatim seed envelope.
    for (const cfg of CONFIGS) {
      game.settings.register(MODULE_ID, cfg.key, {
        scope: "world",
        config: false,
        type: Object,
        default: { schema: cfg.schema, data: cfg.seed },
      });
    }

    // The Garden's rolling event-post store (§21.4) — runtime data, not config.
    game.settings.register(MODULE_ID, SETTINGS.GARDEN_FEED, {
      scope: "world",
      config: false,
      type: Object,
      default: { posts: [] },
    });

    // Tunables overlay — sparse GM overrides shadowing the defaults (§18). Empty
    // until the Config App's Tuning Panel writes to it.
    game.settings.register(MODULE_ID, SETTINGS.TUNABLES, {
      scope: "world",
      config: false,
      type: Object,
      default: { schema: 1, data: {} },
    });

    // User-facing toggles.
    game.settings.register(MODULE_ID, SETTINGS.ICON_RECOLOR_ENABLED, {
      name: "NCSOA.Settings.IconRecolor.Name",
      hint: "NCSOA.Settings.IconRecolor.Hint",
      scope: "world",
      config: true,
      type: Boolean,
      default: true,
    });
    game.settings.register(MODULE_ID, SETTINGS.LIVE_REFRESH, {
      name: "NCSOA.Settings.LiveRefresh.Name",
      hint: "NCSOA.Settings.LiveRefresh.Hint",
      scope: "world",
      config: true,
      type: Boolean,
      default: true,
    });
    // Archetype rework A3 (GM 2026-11-12): the read can be "type plus affiliation" (a faction only with evidence) or
    // the classic single read, kept selectable while play-testing.
    game.settings.register(MODULE_ID, SETTINGS.READ_MODEL, {
      name: "How factions are read",
      hint: "Type plus affiliation: someone reads as a faction only when its colours plus one other sign show. Classic: the old single read, where looking like a faction's type was enough.",
      scope: "world",
      config: true,
      type: String,
      choices: { affiliation: "Type plus affiliation (new)", classic: "Classic single read" },
      default: "affiliation",
      onChange: () => Hooks.callAll("ncsoaReadModelChanged"),
    });
    game.settings.register(MODULE_ID, SETTINGS.STANDS_OUT_MODE, {
      name: "NCSOA.Settings.StandsOut.Name",
      hint: "NCSOA.Settings.StandsOut.Hint",
      scope: "world",
      config: true,
      type: String,
      choices: {
        gm: "NCSOA.Settings.StandsOut.GM",
        penalty: "NCSOA.Settings.StandsOut.Penalty",
        dvStep: "NCSOA.Settings.StandsOut.DvStep",
      },
      default: "gm",
    });
    // Design pass 2: the item Style tab sits inside CPR's own sheet, so by default it wears CPR's colours
    // (and follows CPR's light / dark theme setting). Per user.
    game.settings.register(MODULE_ID, SETTINGS.ITEM_TAB_LOOK, {
      name: "NCSOA.Settings.ItemTabLook.Name",
      hint: "NCSOA.Settings.ItemTabLook.Hint",
      scope: "client",
      config: true,
      type: String,
      choices: { cpr: "NCSOA.Settings.ItemTabLook.CPR", nightCity: "NCSOA.Settings.ItemTabLook.NightCity" },
      default: "cpr",
      onChange: (v) => document.body?.classList.toggle("ncsoa-cpr-look", v !== "nightCity"), // windows, dialogs, item tab, chat cards
    });
    game.settings.register(MODULE_ID, SETTINGS.TAILOR_APPROVAL, {
      name: "NCSOA.Settings.TailorApproval.Name",
      hint: "NCSOA.Settings.TailorApproval.Hint",
      scope: "world", config: true, type: Boolean, default: true,
    });
    game.settings.register(MODULE_ID, SETTINGS.PLAYERS_EDIT_STYLE, {
      name: "NCSOA.Settings.PlayersEditStyle.Name",
      hint: "NCSOA.Settings.PlayersEditStyle.Hint",
      scope: "world", config: true, type: Boolean, default: false,
    });
    // R3: the parked extras. Off by default except tension; flip on to bring them back.
    for (const [key, def, req] of [
      [SETTINGS.CLASSIC_STYLE_CHECKER, false, true],
      [SETTINGS.TENSION_ENABLED, true, false],
      [SETTINGS.GARMENT_ICONS, true, false],
    ]) {
      const n = { classicStyleChecker: "ClassicStyleChecker", tensionEnabled: "Tension", garmentIcons: "GarmentIcons" }[key];
      game.settings.register(MODULE_ID, key, {
        name: `NCSOA.Settings.${n}.Name`, hint: `NCSOA.Settings.${n}.Hint`,
        scope: "world", config: true, type: Boolean, default: def, requiresReload: req,
        ...(key === SETTINGS.GARMENT_ICONS ? { onChange: (on) => { if (!on) putOriginalIconsBack(); } } : {}),
      });
    }
    // 2026-11-25: caring for clothes (wash, tailor, Over / Under) only in downtime, and the window that allows it.
    game.settings.register(MODULE_ID, SETTINGS.CARE_IN_DOWNTIME, {
      name: "NCSOA.Settings.CareInDowntime.Name", hint: "NCSOA.Settings.CareInDowntime.Hint",
      scope: "world", config: true, type: Boolean, default: false,
    });
    game.settings.register(MODULE_ID, SETTINGS.CARE_WINDOW, {
      name: "Care window open", scope: "world", config: false, type: Boolean, default: false,
      onChange: () => { for (const app of Object.values(ui.windows ?? {})) if (app?.constructor?.name === "WardrobeApp") app.render(false); },
    });
    // Garment icons, two looks (2026-11-12): detailed (shadow side, seams, stitching) or flat (the original).
    game.settings.register(MODULE_ID, SETTINGS.GARMENT_ICON_STYLE, {
      name: "NCSOA.Settings.GarmentIconStyle.Name", hint: "NCSOA.Settings.GarmentIconStyle.Hint",
      scope: "world", config: true, type: String, default: "detailed",
      choices: { detailed: "NCSOA.Settings.GarmentIconStyle.Detailed", flat: "NCSOA.Settings.GarmentIconStyle.Flat" },
      onChange: () => {
        for (const app of Object.values(ui.windows ?? {})) if (app?.options?.classes?.includes?.("ncsoa")) app.render(false);
        // The items' own icons follow the new look (primary GM only; the others just re-render).
        import("../services/icon-bake.mjs").then(async (m) => {
          const { isPrimaryGM } = await import("../services/sockets.mjs");
          if (!isPrimaryGM() || !game.settings.get(MODULE_ID, SETTINGS.GARMENT_ICONS_ON_ITEMS) || !game.settings.get(MODULE_ID, SETTINGS.GARMENT_ICONS)) return;
          ui.notifications?.info("Redrawing the clothing icons in the new look…");
          const t = await m.bakeAll();
          ui.notifications?.info(`Clothing icons: ${t.baked} redrawn, ${t.same} already right.`);
        });
      },
    });
    game.settings.register(MODULE_ID, SETTINGS.GARMENT_BADGES, {
      scope: "world", config: false, type: Object,
      default: { condition: true, tailored: true, brand: true, faction: true, armor: true },
    });
    game.settings.register(MODULE_ID, SETTINGS.GARMENT_ICONS_ON_ITEMS, {
      name: "NCSOA.Settings.GarmentIconsOnItems.Name", hint: "NCSOA.Settings.GarmentIconsOnItems.Hint",
      scope: "world", config: true, type: Boolean, default: true,
      onChange: (on) => { if (!on) putOriginalIconsBack(); },
    });
    game.settings.register(MODULE_ID, SETTINGS.CONDITION_DYNAMICS, {
      name: "NCSOA.Settings.ConditionDynamics.Name",
      hint: "NCSOA.Settings.ConditionDynamics.Hint",
      scope: "world",
      config: true,
      type: Boolean,
      default: true,
    });
  },

  // ---- schema version -------------------------------------------------------

  getSchemaVersion() {
    return game.settings.get(MODULE_ID, SETTINGS.SCHEMA_VERSION);
  },

  async setSchemaVersion(v) {
    return game.settings.set(MODULE_ID, SETTINGS.SCHEMA_VERSION, v);
  },

  // ---- config envelopes -----------------------------------------------------

  /**
   * Raw envelope `{ schema, data }` for a config key. Returns the registered
   * default when never written.
   * @param {string} key SETTINGS.*
   */
  getEnvelope(key) {
    return game.settings.get(MODULE_ID, key);
  },

  /**
   * Persist a raw envelope for a config key.
   * @param {string} key SETTINGS.*
   * @param {{schema:number, data:*}} envelope
   */
  async setEnvelope(key, envelope) {
    return game.settings.set(MODULE_ID, key, envelope);
  },

  /**
   * The config DATA blob for a key (envelope unwrapped).
   * @param {string} key SETTINGS.*
   */
  get(key) {
    return this.getEnvelope(key)?.data;
  },

  /**
   * Write a config DATA blob, preserving (or setting) the envelope schema.
   * @param {string} key SETTINGS.*
   * @param {*} data
   * @param {number} [schema] override the stored schema stamp
   */
  async set(key, data, schema) {
    const current = this.getEnvelope(key);
    const nextSchema = schema ?? current?.schema ?? 1;
    return this.setEnvelope(key, { schema: nextSchema, data });
  },
};
