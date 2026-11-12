/**
 * engine/types.mjs — the type read, "what are you?" (archetype rework A4, accepted by the GM 2026-11-12).
 *
 * Replaces the classic additive pile of ~40 adjustments (archetypes.mjs, kept for the "Classic" read setting and
 * the parity gate) with six named parts, each scored 0–1 and weighted (tunables types.weights):
 *   style   — how the worn styles match the archetype's mix, less its unwanted styles
 *   garments — telling garments on show (config/telling-garments.mjs); left out when the outfit has no garment data
 *   chrome  — the right kind and amount of chrome (or none, for types that don't show it)
 *   cost    — the outfit's cost against the archetype's band
 *   kit     — armour and visible weapons against what the type carries
 *   role    — the character's Role (left out with no Role)
 * plus a small nudge from condition (worn, damaged) and fit (tailored). Confidence = the weighted average × 100.
 * Every read carries its parts and its top three reasons in plain words. W&S sharpens the top read, COOL pulls
 * reads toward the average, and a weak best read becomes "Unaffiliated", as before.
 *
 * Pure. Output has the same shape as detectAllArchetypes (plus parts and reasons), so every consumer works as is.
 */

import { getTunables } from "../config/tunables.mjs";
import { TELLING_GARMENTS } from "../config/telling-garments.mjs";
import { typeRegister } from "./auto-tone.mjs";

const REGISTER_WORDS = ["intimate", "casual", "street", "formal", "ceremonial"];

const CHROME = ["visible_chrome", "hidden_chrome", "fashionware", "bioware", "borgware", "display_chrome", "combat_chrome"];
const SHOWN = new Set(["visible_chrome", "fashionware", "borgware", "display_chrome", "combat_chrome"]);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const nice = (k) => String(k).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/**
 * @param {object} p
 * @param {object} p.collected      collect() output (styles, equippedClothing, totalCost, weapons, armor, roleData)
 * @param {object} p.cyberwareData  analyzeCyberware() output (profileCounts, totalCount)
 * @param {object} p.archetypes     FACTION_ARCHETYPES
 * @param {object[]} [p.pieces]     visible worn pieces { name, garment, condition, fit }
 * @param {object} [p.socialStats]
 * @param {object} [p.roleData]
 * @param {object} [p.roleProfiles]
 * @param {object} [p.scMods]       gear injections (virtual styles, archetype nudges) as in the classic read
 * @param {object} [p.telling]      archetype → telling garments (default config/telling-garments.mjs)
 */
export function detectTypes({ collected, cyberwareData, archetypes, pieces = [], socialStats = null, roleData = null, roleProfiles = null, scMods = null, telling = TELLING_GARMENTS, register = null, tunables = getTunables() }) {
  if (!archetypes) return [];
  const T = tunables.types;
  const P = tunables.archetypes.postProcess;

  // The worn style mix (gear injections included, as in the classic read).
  const counts = { ...collected.styles };
  if (scMods?.hasModifiers) for (const [s, n] of Object.entries(scMods.styles ?? {})) counts[s] = Math.max(0, (counts[s] || 0) + Math.round(n));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const mix = Object.fromEntries(Object.entries(counts).filter(([, n]) => n > 0).map(([s, n]) => [s, n / Math.max(1, total)]));
  const topStyles = Object.entries(mix).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([s]) => nice(s));

  const chromeCounts = Object.fromEntries(CHROME.map((c) => [c, cyberwareData?.profileCounts?.[c] ?? 0]));
  const shownChrome = CHROME.filter((c) => SHOWN.has(c)).reduce((n, c) => n + chromeCounts[c], 0);
  const allChrome = cyberwareData?.totalCount ?? CHROME.reduce((n, c) => n + chromeCounts[c], 0);
  const dominant = CHROME.map((c) => [c, chromeCounts[c]]).sort((a, b) => b[1] - a[1])[0];
  const dominantChrome = dominant?.[1] > 0 ? dominant[0] : "none";
  const cost = collected.totalCost ?? 0;
  const armour = collected.armor?.equipped?.length ?? 0;
  const weapons = collected.weapons?.equipped?.length ?? 0;
  const worn = new Set(pieces.map((p) => p.garment).filter(Boolean));
  const shabby = pieces.length ? pieces.filter((p) => ["worn", "damaged", "bloodied"].includes(p.condition)).length / pieces.length : 0;
  const tailored = pieces.length ? pieces.filter((p) => p.fit === "tailored").length / pieces.length : 0;
  const rolePrimary = roleData?.hasRole ? roleProfiles?.[roleData.primaryRole?.key] ?? null : null;

  const results = [];
  for (const [key, a] of Object.entries(archetypes)) {
    const parts = [];
    const add = (name, score, why) => parts.push({ name, score: clamp01(score), weight: T.weights[name] ?? 0, why });

    // style
    if (total > 0) {
      const all = new Set([...Object.keys(a.styleProfile ?? {}), ...Object.keys(mix)]);
      let l1 = 0;
      all.forEach((s) => { l1 += Math.abs((a.styleProfile?.[s] ?? 0) - (mix[s] ?? 0)); });
      const anti = Object.entries(a.antiStyles ?? {}).reduce((n, [s, pen]) => n + (mix[s] ?? 0) * Math.abs(pen) / 100 * T.antiStyleFactor, 0);
      add("style", 1 - l1 / 2 - anti, `${topStyles.join(" and ")}${anti > 0.05 ? " (with styles this type avoids)" : ""}`);
    }
    // telling garments
    const tell = telling?.[key] ?? [];
    if (worn.size && tell.length) {
      const hits = tell.filter((g) => worn.has(g));
      const names = pieces.filter((p) => hits.includes(p.garment)).map((p) => p.name).slice(0, 2);
      add("garments", hits.length / Math.min(T.garmentsNeeded, tell.length), hits.length ? `your ${names.join(" and ")}` : `none of the telling pieces (${tell.slice(0, 3).join(", ")})`);
    }
    // chrome
    const cw = a.chromeWeight ?? 0;
    if (cw >= T.chrome.expectsAbove) {
      const kind = dominantChrome === a.chromeProfile ? 1 : (chromeCounts[a.chromeProfile] ?? 0) > 0 ? 0.6 : allChrome > 0 ? 0.25 : 0.15;
      const expected = cw * 10;
      const amount = 1 - Math.min(1, Math.abs(allChrome - expected) / Math.max(3, expected));
      add("chrome", 0.6 * kind + 0.4 * amount, allChrome ? `${allChrome} chrome, mostly ${nice(dominantChrome).toLowerCase()}` : "no chrome, where this type shows some");
    } else {
      // Everyone in Night City carries a little chrome: a couple of pieces past what the type expects are fine.
      const over = Math.max(0, shownChrome - cw * 10 - T.chrome.lowGrace);
      add("chrome", 1 - Math.min(1, over / T.chrome.lowTolerance), shownChrome ? `${shownChrome} chrome on show` : "no chrome on show");
    }
    // cost
    const ce = a.costExpectation;
    if (ce) {
      let c;
      if (cost <= 0) c = ce.floor > 500 ? 0.1 : 0.4;
      else if (cost < ce.floor) c = 0.5 * cost / Math.max(1, ce.floor);
      else if (cost < ce.sweet) c = 0.5 + 0.5 * (cost - ce.floor) / Math.max(1, ce.sweet - ce.floor);
      else if (!ce.ceiling || cost <= ce.ceiling) c = 1;
      else c = Math.max(0, 1 - (cost - ce.ceiling) / Math.max(1, ce.ceiling));
      add("cost", c, `an outfit worth ${cost.toLocaleString()}eb`);
    }
    // kit: armour and visible weapons
    const tol = a.armorTolerance ?? 0;
    let kit = tol > 0 ? (armour ? 1 : 0.5) : tol < 0 ? (armour ? Math.max(0, 1 - armour * 0.4) : 1) : 0.8;
    if (weapons && T.unarmedFamilies.includes(a.parent)) kit *= 0.5;
    add("kit", kit, armour ? `${armour} piece${armour > 1 ? "s" : ""} of armour on show` : weapons ? `${weapons} visible weapon${weapons > 1 ? "s" : ""}` : "no armour or weapons on show");
    // register (2026-11-12): how dressed up the outfit is against how this type dresses. Left out with no read.
    if (register != null && (T.weights.register ?? 0) > 0) {
      const R = tunables.tone?.typeRead ?? {};
      const want = typeRegister(key, a.parent, tunables.tone ?? {});
      const steps = Math.max(0, Math.abs(register - want) - (R.tolerance ?? 0));
      const reg = Math.round(register);
      add("register", 1 - steps * (R.perStep ?? 0.4), steps < 0.5 ? `dressed ${REGISTER_WORDS[reg]}, as this type does` : `dressed ${REGISTER_WORDS[reg]}; this type dresses ${REGISTER_WORDS[want]}`);
    }
    // role
    if (rolePrimary?.archetypeAffinity) {
      const aff = rolePrimary.archetypeAffinity;
      const inList = (l) => (l ?? []).includes(a.parent) || (l ?? []).includes(key);
      const r = inList(aff.primary) ? 1 : inList(aff.secondary) ? 0.7 : inList(aff.conflicting) ? 0.1 : 0.45;
      const roleName = rolePrimary.label ?? roleData.primaryRole.key;
      add("role", r, r >= 0.9 ? `a ${roleName} by Role` : r >= 0.6 ? `close to a ${roleName}'s look` : `not what a ${roleName} usually wears`);
    }

    const wsum = parts.reduce((n, x) => n + x.weight, 0);
    let score = wsum > 0 ? parts.reduce((n, x) => n + x.score * x.weight, 0) / wsum : 0;
    // condition and fit
    if (T.streetFamilies.includes(a.parent)) score += shabby * T.nudge.shabby - tailored * T.nudge.tailoredAway;
    if (T.polishedFamilies.includes(a.parent)) score += tailored * T.nudge.tailored - shabby * T.nudge.shabbyAway;
    if (scMods?.archetypes?.[key]) score += scMods.archetypes[key] / 100;
    if (total === 0) score *= T.noClothesFactor;
    const confidence = Math.max(0, Math.min(100, Math.round(score * 100)));

    const reasons = parts.filter((x) => x.score >= T.reasonMin).sort((x, y) => y.score * y.weight - x.score * x.weight).slice(0, 3).map((x) => x.why);
    results.push({
      key, label: a.label, parent: a.parent ?? null, confidence, description: a.description,
      styleProfile: a.styleProfile, chromeProfile: a.chromeProfile, chromeWeight: cw, costExpectation: a.costExpectation, armorTolerance: tol,
      parts, reasons,
    });
  }

  // W&S sharpens the top read; COOL pulls reads toward the average (as the classic read).
  results.sort((a, b) => b.confidence - a.confidence);
  if (socialStats && socialStats.wardrobeAndStyle >= P.wsSharpen.minWS && results[0]) results[0].confidence = Math.min(100, results[0].confidence + socialStats.wardrobeAndStyle * T.wsSharpenPer);
  if (socialStats && socialStats.cool >= P.coolMask.minCool) {
    const avg = results.reduce((n, r) => n + r.confidence, 0) / Math.max(1, results.length);
    results.forEach((r) => { r.confidence = Math.max(0, Math.min(100, Math.round(r.confidence + (avg - r.confidence) * P.coolMask.factor * ((socialStats.cool - P.coolMask.baseline) / P.coolMask.divisor)))); });
  }
  results.sort((a, b) => b.confidence - a.confidence);
  if (!results.length || results[0].confidence < T.unaffiliatedBelow) {
    results.unshift({
      key: "unaffiliated", label: "Unaffiliated", parent: null, confidence: T.unaffiliatedBelow, isUnaffiliated: true,
      description: "No strong type reads off this look. Just another face in the Night City crowd, which here can be the smartest play of all.",
      styleProfile: {}, chromeProfile: "hidden_chrome", chromeWeight: 0, costExpectation: null, armorTolerance: 0, parts: [],
      reasons: [results[0] ? `closest: ${results[0].label} (${results[0].confidence})` : "nothing to read"],
    });
  }
  return results;
}
