/**
 * gm-dashboard-app.mjs — the GM Dashboard (M3): scene-wide style intelligence.
 *
 * Five tabs (matching Phase 82): Party Readout · All-Scene Readout · Scene Gate ·
 * Disguise Detector · Faction Tensions. Renders from the engine via the scene-token
 * pipeline (services/style-reads → computeSceneTokens) plus the gate / disguise /
 * tension reads. No engine logic here — gathers the scene's tokens + config and
 * formats. GM-only launch (scene control).
 *
 * V1 Application by decision D2.
 * Spec: SC-Module-Architecture-Guide.md §6 (M3), §14.8, §16.5, §29.1, §4.1
 */

import { MODULE_ID, VERDICTS } from "../constants.mjs";
import { enhancePickers } from "./components/picker.mjs";
import { formatStyleName } from "../engine/recommendations.mjs";

const FIT_STAMP = { fits: VERDICTS.fits, even: VERDICTS.even, out: VERDICTS.out };
const DOOR_STAMP = { green: VERDICTS.letIn, yellow: VERDICTS.flagged, red: VERDICTS.turnedAway };
const initial = (name) => String(name ?? "?").trim().charAt(0).toUpperCase() || "?";

/** A venue's door rules as short readable tags (kind: no = refused, yes = welcome, amb = noticed). */
function doorRules(c = {}) {
  const out = [];
  if (c.minStyleScore) out.push({ text: `Style ${c.minStyleScore}+` });
  if (c.maxStyleScore) out.push({ text: `Style under ${c.maxStyleScore}`, kind: "amb" });
  if (c.minTier) out.push({ text: `Tier ${c.minTier}+` });
  if (c.minRep) out.push({ text: `Rep ${c.minRep}+` });
  if (c.maxRep != null) out.push({ text: `Rep ${c.maxRep} or less`, kind: "amb" });
  if (c.minCool) out.push({ text: `COOL ${c.minCool}+` });
  if (c.minGrooming) out.push({ text: `Grooming ${c.minGrooming}+` });
  if (c.minWS) out.push({ text: `Wardrobe & Style ${c.minWS}+` });
  if (c.dressCode) out.push({ text: `Dress: ${c.dressCode}` });
  if (c.formality != null) out.push({ text: `Dress ${["Intimate", "Casual", "Street", "Formal", "Ceremonial"][c.formality] ?? c.formality}` });
  if (c.likesVibe?.length) out.push({ text: `Likes ${c.likesVibe.join(", ")}`, kind: "yes" });
  if (c.dislikesVibe?.length) out.push({ text: `Notices ${c.dislikesVibe.join(", ")}`, kind: "amb" });
  for (const st of c.requiredStyles ?? []) out.push({ text: `Wear ${formatStyleName(st)}`, kind: "yes" });
  for (const st of c.bannedStyles ?? []) out.push({ text: `No ${formatStyleName(st)}`, kind: "no" });
  const pol = { banned: ["no", "No"], tolerated: [null, null], allowed: [null, null], preferred: ["yes", "welcome"], required: ["yes", "required"] };
  if (c.visibleWeaponsPolicy === "banned") out.push({ text: "No visible weapons", kind: "no" });
  if (c.concealedWeaponsPolicy === "banned") out.push({ text: "No hidden weapons either", kind: "no" });
  if (c.visibleChromePolicy === "banned") out.push({ text: "No visible chrome", kind: "no" });
  if (c.visibleChromePolicy === "preferred") out.push({ text: "Chrome welcome", kind: "yes" });
  if (c.visibleChromePolicy === "required") out.push({ text: "Chrome expected", kind: "yes" });
  if (c.minVisibleChrome) out.push({ text: `${c.minVisibleChrome}+ visible chrome`, kind: "yes" });
  void pol;
  return out;
}
import { evaluateGate } from "../engine/scene-gate.mjs";
import { venueOptions } from "./components/venue-options.mjs";
import { scanFactionTensions } from "../engine/faction-tension.mjs";
import { confidence as disguiseConfidence, dc as disguiseDC, disguiseDetection, applyScModsToDisguise, applyUniformToDisguise, registerForFaction } from "../engine/disguise.mjs";
import { matchSoftUniform } from "../engine/uniforms.mjs";
import { getUniforms, uniformForGroup } from "../services/uniforms.mjs";
import { computeSceneTokens } from "../services/style-reads.mjs";
import { sceneActors, resolveActorKey } from "../services/scene-actors.mjs";
import { getEngineConfig } from "../services/engine-config.mjs";
import { activeSceneStyle } from "../data/flags.mjs";
import { postGateVerdict } from "../services/chat-cards.mjs";
import { emitSocket, ownersOf, MESSAGE } from "../services/sockets.mjs";
import { recordPublicRead } from "../services/known-for.mjs";
import { addEventPost, eventPostFromTemplate } from "../services/garden.mjs";
import { heatmapView, ringView } from "./components/charts.mjs";
import { getTunables } from "../config/tunables.mjs";
import { getOverrides, setOverrides } from "../data/flags.mjs";
import { glossary } from "../engine/metrics.mjs";
import { humanize } from "../config/style-tab-schema.mjs";
import { computeFit, computeDisguiseRoll } from "../services/red-context.mjs";
import { sceneContext } from "../engine/summary.mjs";
import { openGlossaryDialog } from "./components/register.mjs";
import { bindFolds } from "./components/folds.mjs";
import { setSceneStyle } from "../data/flags.mjs";
import { GMConfigApp } from "./gm-config-app.mjs";
import { affiliationView } from "./components/affiliation-view.mjs";

// Design pass 3: one job per tab. Pins live on each person in Scene; faction tension has its own tab; Help and
// Tuning are header buttons.
const TABS = [
  { id: "scene", label: "Scene", icon: "fa-street-view" },
  { id: "gate", label: "Door", icon: "fa-door-open" },
  { id: "disguise", label: "Disguise", icon: "fa-mask" },
  { id: "tension", label: "Tension", icon: "fa-bolt" },
];
/** Old tab ids (API callers, saved state) → the tab that holds them now. */
const TAB_ALIAS = { readout: "scene", overrides: "scene", help: "scene" };
const THREAT_CLASS = { low: "low", moderate: "moderate", high: "high", extreme: "extreme" };

const HEAT_CLASS = { COLD: "cold", WARM: "warm", HOT: "hot", BLAZING: "blazing" };
const DEFAULT_PERCEPTION = 12;

export class GMDashboardApp extends Application {
  constructor(options = {}) {
    super(options);
    this.currentTab = TAB_ALIAS[options.tab] ?? options.tab ?? "scene";
    this.gateKey = null;
    this.disguiseFaction = null;
    this.perception = DEFAULT_PERCEPTION;
    this.districtKey = null;
  }

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: "ncsoa-gm",
      classes: ["ncsoa", "ncsoa-gm"],
      template: `modules/${MODULE_ID}/templates/gm-dashboard.hbs`,
      width: 820,
      height: 880,
      scrollY: [".ncsoa-sc-content", ".window-content"], // R3: live refresh keeps your place
      resizable: true,
      title: "Style Over All — GM Dashboard",
    });
  }

  /** Session singleton — every open() reuses ONE instance. A fresh instance per
   *  click would (a) reset the gate/faction/district/perception selections on every
   *  reopen and (b) render a second copy into the same DOM id while the first is
   *  open, leaving a stale instance behind. Selections persist until reload. */
  static _instance = null;

  static open(tab) {
    const app = (this._instance ??= new GMDashboardApp());
    if (tab === "help") openGlossaryDialog();
    if (tab) app.currentTab = TAB_ALIAS[tab] ?? tab;
    app.render(true);
    if (app.rendered) app.bringToTop();
    return app;
  }

  /** The people on the scene (services/scene-actors.mjs: people only, no hidden tokens, unlinked tokens apart). */
  _sceneActors() {
    return sceneActors();
  }

  getData() {
    const tabs = TABS.filter((t) => t.id !== "tension" || this._tensionOn()).map((t) => ({ ...t, active: t.id === this.currentTab }));
    const base = { tabs, tab: this.currentTab };

    try {
      const config = getEngineConfig();
      const actors = this._sceneActors();
      const pcCount = actors.filter((a) => a.hasPlayerOwner).length;
      base.counts = { pcs: pcCount, npcs: actors.length - pcCount, total: actors.length };

      if (!tabs.some((t) => t.id === this.currentTab)) this.currentTab = "scene";
      base.tabWord = tabs.find((t) => t.id === this.currentTab)?.label ?? "Scene";
      if (actors.length === 0) return { ...base, empty: true };

      const tokens = computeSceneTokens(actors, config);
      const pcs = tokens.filter((t) => t.isPC);

      switch (this.currentTab) {
        case "scene": {
          let tags = {};
          try { tags = activeSceneStyle(); } catch { tags = {}; }
          const gate = tags.gate ? config.sceneGates?.gates?.[tags.gate] : null;
          const pins = Object.fromEntries(this._overridesData(tokens, config).rows.map((r) => [r.actorId, r]));
          this._pinOpen ??= new Set();
          const districts = config.districts ?? {};
          const gatesAll = config.sceneGates?.gates ?? {};
          const byName = (a, b) => a.name.localeCompare(b.name);
          return {
            ...base, isScene: true,
            sceneName: tags.scene?.name ?? null,
            hasPlace: !!(tags.district || tags.gate),
            placeOptions: {
              districts: [{ key: "", name: "No district", selected: !tags.district },
                ...Object.entries(districts).map(([k, d]) => ({ key: k, name: d.name || humanize(k), selected: k === tags.district })).sort(byName)],
              gates: venueOptions(gatesAll, districts, { selected: tags.gate ?? null, district: tags.district ?? null }),
            },
            heatView: this.sceneView === "heat",
            sceneTags: (() => {
              const c = sceneContext({ districtKey: tags.district ?? null, gateKey: tags.gate ?? null }, config);
              return {
                district: c.districtName, gate: c.gateName,
                code: c.securityCode, rules: c.streetRules, door: c.venueNotes,
              };
            })(),
            people: tokens.map((t) => {
              const row = this._sceneRow(t, tags, gate, config);
              row.pin = pins[t.actorKey] ?? null;
              row.pinOpen = this._pinOpen.has(t.actorKey);
              return row;
            }).sort((a, b) => b.sortKey - a.sortKey),
            heatmap: heatmapView(tokens),
          };
        }
        case "tension": return { ...base, isTension: true, tension: this._tensionData(tokens, config) };
        case "gate": return { ...base, isGate: true, gate: this._gateData(tokens, config) };
        case "disguise": return { ...base, isDisguise: true, disguise: this._disguiseData(pcs, config) };
        default: return { ...base, empty: true };
      }
    } catch (e) {
      console.error("Night City: Style Over All | GM Dashboard compute failed:", e);
      return { ...base, error: true };
    }
  }

  // ── shapers ────────────────────────────────────────────────────────────────

  _tensionOn() {
    try { return game.settings.get(MODULE_ID, "tensionEnabled"); } catch { return true; }
  }

  /** R3 Scene row: the table answers per person, in RED's numbers (from the R1 readouts). */
  _sceneRow(t, tags, gate, config) {
    const gateResult = gate ? evaluateGate({ tokenData: t, criteria: gate.criteria ?? {}, factions: config.factions.FACTIONS }) : null;
    const fit = (tags.district || gate)
      ? computeFit(t, { districtKey: tags.district ?? null, gateKey: tags.gate ?? null, gateResult, config })
      : null;
    const red = t.red ?? {};
    return {
      initial: initial(t.name),
      stamp: fit ? { ...FIT_STAMP[fit.verdict], sm: true } : null,
      sortKey: (fit?.verdict === "out" ? 1000 : fit?.verdict === "even" ? 500 : 0) + (t.heat?.value ?? 0),
      name: t.name, img: t.img, isPC: t.isPC,
      arch: t.topArch?.label || "—", archManual: !!t.topArch?.pinned,
      archWhy: (t.archetypes?.[0]?.reasons ?? []).join(" · "), aff: affiliationView(t.affiliation),
      fit: fit ? { verdict: fit.verdict, label: fit.label, why: fit.components.map((c) => `${c.term}: ${c.source}`).join("; ") } : null,
      spot: red.spot?.dv ?? null,
      threat: red.threat ? { band: red.threat.band, cls: THREAT_CLASS[red.threat.band] ?? "low", plus: red.threat.plus } : null,
      heat: { value: t.heat.value, cls: HEAT_CLASS[t.heat.level] || "cold", manual: !!t.heat.overridden },
      conceal: { hidden: "carries a hidden weapon", prints: "hidden weapon prints", exposed: "weapon in plain view" }[red.conceal?.status] ?? null,
      concealBad: red.conceal?.status === "prints" || red.conceal?.status === "exposed",
      recognised: red.recognised?.onSight ?? false,
      drip: red.drip?.label ?? null,
    };
  }

  _row(t) {
    return {
      name: t.name, img: t.img, isPC: t.isPC,
      style: t.styleScore, tier: t.tier?.name, grade: t.tier?.grade,
      // §14.3: a pinned value is clearly flagged wherever it surfaces.
      heat: { value: t.heat.value, cls: HEAT_CLASS[t.heat.level] || "cold", manual: !!t.heat.overridden },
      danger: { value: t.danger.value, color: t.danger.color },
      arch: t.topArch?.label || "—",
      archManual: !!t.topArch?.pinned,
      drip: t.drip?.rating,
    };
  }

  /** §14.3 — the per-actor read-pin editor (writes the actor's OVERRIDES flag). */
  _overridesData(tokens, config) {
    const archetypeDefs = config.factions.FACTION_ARCHETYPES ?? {};
    const archOptions = Object.entries(archetypeDefs).map(([key, a]) => ({ key, label: a.label || humanize(key) }));
    const tierOptions = Object.keys(getTunables().brand?.tierCost ?? {}).map((key) => ({ key, label: humanize(key) }));
    const rows = tokens.map((t) => {
      const actor = resolveActorKey(t.actorKey);
      const o = actor ? getOverrides(actor) ?? {} : {};
      return {
        actorId: t.actorKey, name: t.name, img: t.img, isPC: t.isPC,
        computed: { arch: t.topArch?.label || "—", heat: t.heat.value },
        any: Object.keys(o).length > 0,
        archetype: o.archetype ?? "",
        archOptions: archOptions.map((a) => ({ ...a, selected: a.key === o.archetype })),
        heatMode: o.heat?.mode ?? "",
        heatValue: o.heat?.value ?? 0,
        disguise: o.disguise ?? "",
        brandTier: o.brandTier ?? "",
        tierOptions: tierOptions.map((tr) => ({ ...tr, selected: tr.key === o.brandTier })),
      };
    });
    return { rows };
  }

  /** Write one actor's override record from its editor row's controls. */
  async _writeOverrides(key, rowEl) {
    const actor = resolveActorKey(key);
    if (!actor) return;
    const $row = $(rowEl);
    const val = (name) => $row.find(`[data-override='${name}']`).val();
    const o = {};
    if (val("archetype")) o.archetype = val("archetype");
    const heatMode = val("heat-mode");
    if (heatMode === "offset" || heatMode === "force") o.heat = { mode: heatMode, value: Number(val("heat-value")) || 0 };
    if (val("disguise")) o.disguise = val("disguise");
    if (val("brand-tier")) o.brandTier = val("brand-tier");
    await setOverrides(actor, o);
    this.render(false);
  }

  _gateData(tokens, config) {
    const gates = config.sceneGates?.gates || {};
    const keys = Object.keys(gates);
    // Auto-arm (§14.8): the active scene's tagged gate is the default selection.
    const armed = activeSceneStyle().gate;
    const selected =
      (this.gateKey && gates[this.gateKey] ? this.gateKey : null) ??
      (armed && gates[armed] ? armed : null) ??
      keys[0];
    const gate = gates[selected];
    const factions = config.factions.FACTIONS;
    const results = tokens.map((t) => {
      const { status, issues, checks } = evaluateGate({ tokenData: t, criteria: gate.criteria, factions });
      const MARK = { red: { icon: "fa-xmark", cls: "no" }, yellow: { icon: "fa-triangle-exclamation", cls: "amb" }, green: { icon: "fa-check", cls: "yes" } };
      return {
        name: t.name, img: t.img, isPC: t.isPC, initial: initial(t.name), status,
        stamp: { ...DOOR_STAMP[status], sm: true },
        issues: issues.filter((i) => i.severity !== "green").map((i) => ({ ...i, amb: i.severity === "yellow" })), // the engine's "all clear" line is not an issue
        checks: (checks ?? []).map((c) => ({ ...c, ...MARK[c.severity] })),
        why: status === "green" ? "Meets every rule." : status === "yellow" ? "Gets in. The door notices what's marked ⚠ and remembers them." : "Turned away for what's marked ✗.",
      };
    });
    return {
      rules: doorRules(gate.criteria),
      icon: gate.icon ?? "fa-door-open",
      options: venueOptions(gates, config.districts, { selected, district: activeSceneStyle().district ?? null, none: null }),
      selectedName: gate.name,
      description: gate.description,
      notes: gate.criteria.notes,
      results,
    };
  }

  _disguiseData(pcs, config) {
    const factions = config.factions.FACTIONS;
    const archetypes = config.factions.FACTION_ARCHETYPES;
    const keys = Object.keys(factions);
    const selected = this.disguiseFaction && factions[this.disguiseFaction] ? this.disguiseFaction : keys[0];
    const target = factions[selected];
    const perception = Number(this.perception) || 0;

    // The target group's registered uniform, if any — wearing it IS a disguise (§21.2).
    const targetUniform = uniformForGroup(getUniforms(), selected);

    const results = pcs.map((t) => {
      const conf = disguiseConfidence({ collected: t.collected, cyberwareData: t.cyberwareData, targetFactionKey: selected, factions, archetypes });
      const dcCalc = disguiseDC(conf.confidence, t.socialStats);
      // sc.faction.<target> / sc.disguise.dc gear injections (macro §9892–9907, M5).
      const inj = applyScModsToDisguise({
        confidence: conf.confidence, label: conf.label, dcTarget: dcCalc.dc,
        scMods: t.scMods, targetFactionKey: selected,
      });
      // Soft-uniform recognition bonus (M6.5).
      const uniformMatch = targetUniform?.soft
        ? matchSoftUniform({ collected: t.collected, cyberwareData: t.cyberwareData, scMods: t.scMods, signature: targetUniform.soft })
        : null;
      // Keep the uniform's own result: registerForFaction overwrites `applied` with the dress-register flag.
      const uniRes = applyUniformToDisguise({ confidence: inj.confidence, label: inj.label, uniformMatch });
      const uni = registerForFaction(uniRes, t.formality, target, archetypes);
      const familiar = target?.archetype === t.topArch.key;
      const det = disguiseDetection({ dcTarget: inj.dcTarget, viewerPerception: perception, isFamiliarFaction: familiar });
      // §14.3 GM pin: the verdict is the GM's call regardless of the math.
      const forced = t.overrides?.disguise ?? null;
      // §25.1 ring (M9.2): confidence vs the PASSABLE mark from the live dials.
      const ring = ringView({
        value: Math.round(uni.confidence), threshold: getTunables().disguise.labels.passable,
        label: uni.label, size: 64,
      });
      // R1: the disguise as a RED roll — Acting sets the DV; the observer's Human Perception / Perception beats it.
      const roll = computeDisguiseRoll(t, { factionKey: selected, config });
      return {
        roll: { total: roll.total, costumeTotal: roll.costumeTotal, complement: roll.complement, identity: roll.observer?.identity, costume: roll.observer?.costume, look: roll.look ? `${roll.look.word}${roll.look.mod ? ` (${roll.look.mod > 0 ? "+" : ""}${roll.look.mod} vs Perception)` : ""}` : null },
        holdPct: Math.round((roll.odds?.worst ?? 0) * 100),
        initial: initial(t.name),
        duelStamp: forced
          ? { ...(forced === "blown" ? VERDICTS.seenThrough : VERDICTS.holds), sm: true }
          : { ...((roll.odds?.worst ?? 0) >= 0.5 ? VERDICTS.holds : VERDICTS.seenThrough), sm: true },
        name: t.name, img: t.img, readsAs: t.topArch?.label, ring,
        confidence: uni.confidence, label: uni.label, forced: !!forced,
        dc: inj.dcTarget, detected: forced ? forced === "blown" : det.detected,
        margin: forced ? null : det.margin, familiar,
        gearDisguise: inj.applied,
        uniform: uniRes.applied && targetUniform ? { grade: uniRes.grade, bonus: uniRes.uniformBonus, name: targetUniform.name } : null,
      };
    });
    return {
      options: keys.map((k) => ({ key: k, name: factions[k].label || k, selected: k === selected })),
      selectedName: target?.label || selected,
      perception,
      results,
    };
  }

  _tensionData(tokens, config) {
    const districts = config.districts || {};
    const keys = Object.keys(districts);
    // Scene → district (§14.8): the active scene's tag is the default context.
    const tagged = activeSceneStyle().district;
    const selected =
      (this.districtKey && districts[this.districtKey] ? this.districtKey : null) ??
      (tagged && districts[tagged] ? tagged : null);
    const scan = scanFactionTensions({
      tokens,
      district: selected ? districts[selected] : null,
      factions: config.factions.FACTIONS,
      roleProfiles: config.factions.ROLE_PROFILES,
    });
    return {
      options: [{ key: "", name: "— No District —", selected: !selected }, ...keys.map((k) => ({ key: k, name: districts[k].name || k, selected: k === selected }))],
      districtName: scan.district,
      tensions: scan.tensions,
      warnings: scan.warnings,
      clear: scan.tensions.length === 0 && scan.warnings.length === 0,
    };
  }

  /**
   * Run the armed gate (M7.5 — the milestone's "done when"): every PC at the
   * door gets their verdict as a whispered chat card + a live socket ping. The
   * GM keeps the dashboard summary.
   */
  async _runGate() {
    if (!game.user?.isGM) return;
    try {
      const config = getEngineConfig();
      const gates = config.sceneGates?.gates || {};
      const armed = activeSceneStyle().gate;
      const selected =
        (this.gateKey && gates[this.gateKey] ? this.gateKey : null) ??
        (armed && gates[armed] ? armed : null) ??
        Object.keys(gates)[0];
      const gate = gates[selected];
      if (!gate) { ui.notifications?.warn("No scene gate configured."); return; }

      const pcs = computeSceneTokens(this._sceneActors(), config).filter((t) => t.isPC);
      if (!pcs.length) { ui.notifications?.warn("No PC tokens on the canvas to judge."); return; }

      const tally = { green: 0, yellow: 0, red: 0 };
      for (const t of pcs) {
        const actor = resolveActorKey(t.actorKey);
        if (!actor) continue;
        const verdict = evaluateGate({ tokenData: t, criteria: gate.criteria, factions: config.factions.FACTIONS });
        tally[verdict.status] = (tally[verdict.status] ?? 0) + 1;
        await postGateVerdict({ actor, gateName: gate.name, gateNotes: gate.criteria?.notes, verdict });
        emitSocket(MESSAGE.GATE_VERDICT, {
          actorName: actor.name, gateName: gate.name, status: verdict.status,
        }, { targetUserIds: ownersOf(actor) });
        // Getting judged at the door is a PUBLIC read (§16.6 Known For)…
        if (t.topArch?.key) await recordPublicRead(actor, { key: t.topArch.key, label: t.topArch.label });
        // …and door drama makes the feed (§21.4 — the Garden reacts to play).
        if (verdict.status !== "yellow") {
          const post = eventPostFromTemplate(verdict.status === "red" ? "gateRed" : "gateGreen", { name: actor.name, gate: gate.name });
          if (post) await addEventPost(post);
        }
      }
      ui.notifications?.info(
        `${gate.name}: ${tally.green} cleared · ${tally.yellow} flagged · ${tally.red} turned away — verdicts delivered.`
      );
    } catch (e) {
      console.error("Night City: Style Over All | gate run failed:", e);
      ui.notifications?.error("Gate run failed — see console.");
    }
  }

  activateListeners(html) {
    super.activateListeners(html);
    bindFolds(this, html); // R3: folds keep their state across live refreshes
    enhancePickers(html); // design pass 2: searchable venue / faction / archetype lists
    html.find("[data-action='help']").on("click", () => openGlossaryDialog());
    html.find("[data-action='tuning']").on("click", () => new GMConfigApp().render(true));
    // Scene: the place is picked here now (saved on the active scene, as the scene-sidebar dialog does).
    html.find("[data-control='scene-district'], [data-control='scene-gate']").on("change", async () => {
      const scene = game.scenes?.active ?? canvas?.scene;
      if (!scene) { ui.notifications?.warn("There's no active scene to tag."); return; }
      let district = html.find("[data-control='scene-district']").val() || null;
      const gate = html.find("[data-control='scene-gate']").val() || null;
      if (gate && !district) district = getEngineConfig().sceneGates?.gates?.[gate]?.district ?? null;
      await setSceneStyle(scene, { district, gate });
      this.gateKey = gate ?? this.gateKey; this.districtKey = district ?? this.districtKey;
      this.render(false);
    });
    html.find("[data-scene-view]").on("click", (e) => { this.sceneView = e.currentTarget.dataset.sceneView; this.render(false); });
    html.find("[data-action='toggle-pin']").on("click", (e) => {
      const k = e.currentTarget.dataset.actor; this._pinOpen ??= new Set();
      if (this._pinOpen.has(k)) this._pinOpen.delete(k); else this._pinOpen.add(k);
      this.render(false);
    });
    html.find("[data-action='run-gate']").on("click", () => this._runGate());
    html.find("[data-tab]").on("click", (e) => { this.currentTab = e.currentTarget.dataset.tab; this.render(false); });
    html.find("[data-control='gate']").on("change", (e) => { this.gateKey = e.currentTarget.value; this.render(false); });
    html.find("[data-control='faction']").on("change", (e) => { this.disguiseFaction = e.currentTarget.value; this.render(false); });
    html.find("[data-control='district']").on("change", (e) => { this.districtKey = e.currentTarget.value || null; this.render(false); });
    html.find("[data-control='perception']").on("change", (e) => { this.perception = e.currentTarget.value; this.render(false); });
    // §14.3 — every control in an override row writes that actor's full record.
    html.find("[data-override]").on("change", (e) => {
      const row = e.currentTarget.closest("[data-override-actor]");
      if (row) this._writeOverrides(row.dataset.overrideActor, row);
    });
    html.find("[data-action='clear-overrides']").on("click", async (e) => {
      const actor = resolveActorKey(e.currentTarget.dataset.actor);
      if (actor) { await setOverrides(actor, {}); this.render(false); }
    });
  }
}
