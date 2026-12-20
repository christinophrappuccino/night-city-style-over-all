/**
 * engine/summary.mjs — the style summary: ~1 KB of plain data other modules display (R2, 2026-11-11).
 *
 * `computeActorReads` returns everything (~55 KB with live Documents). A HUD or skin wants the four table answers
 * and little else: what they take you for, does your look fit here, how easily you're spotted, do you look like
 * trouble, plus who you are to strangers, the outfit, and a disguise if you're running one.
 *
 * Bands, never colours: each consumer paints with its own palette. Pure (no Foundry): the service
 * (services/style-summary.mjs) gathers the inputs; this shapes them.
 */

export const SUMMARY_VERSION = 2; // 2026-11-13: whose, tones, register, door, pieces, type reasons/parts, disguise look + odds

/**
 * The "where are you" block: district name, its security code and street rules, the venue and its door notes.
 * Fields beyond the name come from content packs (e.g. the Night City 2045 pack) and are simply absent otherwise.
 * @param {{districtKey?, gateKey?}} keys
 * @param {{districts?: object, sceneGates?: object}} config
 */
export function sceneContext({ districtKey = null, gateKey = null } = {}, config = {}) {
  const d = districtKey ? config.districts?.[districtKey] : null;
  const g = gateKey ? config.sceneGates?.gates?.[gateKey] : null;
  const code = d?.securityCode;
  return {
    districtKey: d ? districtKey : null,
    districtName: d?.name ?? null,
    securityCode: code ? { level: code.level ?? null, responder: code.responder ?? null, intensity: code.intensity ?? null } : null,
    streetRules: Array.isArray(d?.streetRules) ? d.streetRules.slice(0, 6) : [],
    gateKey: g ? gateKey : null,
    gateName: g?.name ?? null,
    venueNotes: g?.criteria?.notes ?? g?.description ?? null,
  };
}

const HEAT_BAND = { COLD: "cold", WARM: "warm", HOT: "hot", BLAZING: "blazing" };

/**
 * Is the face hidden? A visible face/eyes covering at major or full coverage (a mask or respirator worn on, a
 * veil), or a hood worn raised. Mirrorshades alone don't hide who you are.
 * @param {object[]} worn  visibility.items
 * @returns {{hidden: boolean, by: string|null}}
 */
export function faceRead(worn = []) {
  for (const w of worn) {
    if ((w.visibility ?? 1) <= 0) continue;
    const covers = ["major", "full"].includes(w.effectiveCoverage);
    if (covers && (w.regions ?? []).includes("face")) return { hidden: true, by: w.name };
    if (w.scSlot === "hood" && w.wearMode === "raised") return { hidden: true, by: w.name };
  }
  return { hidden: false, by: null };
}

/**
 * @param {object} p
 * @param {object} p.reads     computeActorReads output (the observed view for a fair read)
 * @param {object} [p.lens]    applyObserverLens output (null = no observer gating, e.g. the self view)
 * @param {object} [p.observer] resolveObserver output
 * @param {object} [p.fit]     fitVerdict / computeFit output
 * @param {object} [p.disguise] disguiseRoll / computeDisguiseRoll output
 * @param {object} [p.context] { districtKey, districtName, gateKey, gateName }
 * @param {object} [p.archetypeDefs] FACTION_ARCHETYPES (for the parent family)
 * @param {object} [p.slots]   { slotKey: label } to name the outfit slots
 */
export function buildStyleSummary({ reads, lens = null, observer = null, fit = null, disguise = null, context = {}, archetypeDefs = {}, slots = {}, door = null, pieces = null }) {
  const top = reads.archetypes?.[0] ?? null;
  const red = reads.red ?? {};
  const seen = !lens || lens.reveal?.archetype !== false;

  const outfit = {};
  for (const [slot, p] of Object.entries(reads.collected?.parts ?? {})) {
    if (!p?.worn) continue;
    outfit[slot] = { id: p.id, name: p.name, img: p.img ?? null, covered: !!p.covered, slotLabel: slots[slot] ?? slot };
  }

  return {
    v: SUMMARY_VERSION,
    actor: { id: reads.actor?.id ?? null, uuid: reads.actor?.uuid ?? null, name: reads.actor?.name ?? null },
    view: reads.view ?? "self",
    observer: observer ? { kind: observer.kind, value: observer.value, label: observer.label, tier: lens?.tier ?? null } : null,
    context: {
      district: context.districtKey
        ? { key: context.districtKey, name: context.districtName ?? context.districtKey, securityCode: context.securityCode ?? null, streetRules: context.streetRules ?? [] }
        : null,
      venue: context.gateKey ? { key: context.gateKey, name: context.gateName ?? context.gateKey, notes: context.venueNotes ?? null } : null,
    },

    // 1. What do they take me for?
    readAs: top && seen
      ? {
          key: top.key,
          label: top.label ?? top.key,
          parent: archetypeDefs[top.key]?.parent ?? null,
          confidence: Math.round(top.confidence ?? 0),
          pinned: !!top.pinned,
          reasons: (top.reasons ?? []).slice(0, 3),
          parts: (top.parts ?? []).map((p) => ({ name: p.name, score: Math.round((p.score ?? 0) * 100), why: p.why ?? "" })),
          runnersUp: (lens ? lens.reveal?.archetypeRunnersUp : true)
            ? (reads.archetypes ?? []).slice(1, 3).map((a) => ({ key: a.key, label: a.label ?? a.key, confidence: Math.round(a.confidence ?? 0) }))
            : [],
        }
      : { key: null, label: lens?.tier === "failed" ? "Can't get a read" : "Unknown", parent: null, confidence: 0, pinned: false, runnersUp: [] },
    vibes: (lens && lens.reveal?.vibeDescriptor === false)
      ? []
      : (reads.vibes?.dominant ?? []).slice(0, 3).map((v) => (typeof v === "string" ? v : v?.key ?? v?.label)).filter(Boolean),
    vibeLine: (lens && lens.reveal?.vibeDescriptor === false) ? null : (reads.vibes?.descriptor ?? null),
    drip: red.drip ? { category: red.drip.category, label: red.drip.label, grade: red.drip.grade, branded: red.drip.branded } : null,
    recognised: red.recognised ? { rep: red.recognised.rep, chance: red.recognised.chance, onSight: red.recognised.onSight } : null,

    // 2. Does it help or hurt my roll here?
    fit: fit ? { verdict: fit.verdict, label: fit.label, plus: fit.plus, minus: fit.minus, dvUp: fit.dvUp, skills: fit.skills, reason: fit.blurb, mode: fit.mode } : null,

    // 3. Do people notice me?
    spot: red.spot ? { dv: red.spot.dv, band: red.spot.band } : null,
    heat: reads.heat ? { value: reads.heat.value, band: HEAT_BAND[reads.heat.level] ?? "cold", overridden: !!reads.heat.overridden } : null,
    threat: red.threat ? { band: red.threat.band, plus: red.threat.plus, facedownBase: red.threat.facedownBase } : null,
    conceal: red.conceal ? { status: red.conceal.status, count: red.conceal.items?.length ?? 0 } : null,
    face: faceRead(reads.visibility?.items ?? []),

    outfit,
    disguise: disguise
      ? {
          as: disguise.asLabel ?? null, total: disguise.total, complement: disguise.complement, fullSet: disguise.fullSet, observer: disguise.observer,
          // v2: how close the look is, what it does to the costume check, and the odds it holds
          look: disguise.look ? { word: disguise.look.word, mod: disguise.look.mod ?? 0, confidence: disguise.look.confidence ?? null, need: disguise.look.need ?? [], remove: disguise.look.remove ?? [], registerPenalty: disguise.look.registerPenalty ?? 0 } : null,
          holdPct: disguise.odds ? Math.round((disguise.odds.worst ?? 0) * 100) : null,
          costumeHoldPct: disguise.odds ? Math.round((disguise.odds.costume ?? 0) * 100) : null,
          identityHoldPct: disguise.odds ? Math.round((disguise.odds.identity ?? 0) * 100) : null,
        }
      : null,

    // ── v2 (2026-11-13) ──
    // Whose do you look like: the affiliation read (read = colours plus a sign; off = their signs on the wrong type;
    // hint = their colours only).
    whose: (() => {
      const A = reads.affiliation;
      if (!A || (lens && lens.reveal?.archetype === false)) return null;
      const e = (A.entries ?? [])[0];
      const state = e?.read ? "read" : e?.offType ? "off" : e?.hint ? "hint" : "none";
      return { state, key: state === "none" ? null : e.key, label: state === "none" ? null : e.label, signs: state === "none" ? [] : (e.signs ?? []).map((s) => s.detail), line: A.label ?? null, blurb: A.blurb ?? null, active: !!A.active };
    })(),
    // The tones the look leads with, and its dress register.
    tones: (lens && lens.reveal?.vibeDescriptor === false) ? null : {
      leading: reads.vibes?.leading ?? [],
      descriptor: reads.vibes?.descriptor ?? null,
      top: (reads.vibes?.spokes ?? []).filter((s) => s.value > 0).sort((a, b) => b.value - a.value).slice(0, 5).map((s) => ({ tag: s.tag, value: Math.round(s.value * 10) / 10 })),
    },
    register: reads.formality ? { level: reads.formality.register, label: reads.formality.labelKey, value: Math.round((reads.formality.value ?? 0) * 100) / 100, guessed: (reads.formality.guessedCount ?? 0) > 0 } : null,
    // The door at a venue: its verdict and every check, worst first.
    door,
    // What you're wearing, as a wardrobe needs it (icon, layer, what shows, wear state, condition).
    pieces,
  };
}

/** Which top-level summary fields differ (for the change hook's `changed` list). */
export function summaryChanges(prev, next) {
  if (!prev) return Object.keys(next ?? {}).filter((k) => k !== "v");
  const keys = new Set([...Object.keys(prev), ...Object.keys(next ?? {})]);
  return [...keys].filter((k) => k !== "v" && JSON.stringify(prev[k]) !== JSON.stringify(next?.[k]));
}
