/**
 * engine/red-reads.mjs — the table readouts in Cyberpunk RED's own numbers (R1, 2026-11-11).
 *
 * The rework's test for every feature is one of three table questions: what do they take me for, does my look
 * help or hurt this roll, do people notice me. These answer the last two (plus who recognises you) with things a
 * player can roll against: a DV on the 9/13/15/17/21/24 ladder, RED's +1 complementary bonus, Facedown.
 *
 * Pure (Engine Rule): data in, explainable results out `{value, label, blurb, components, tunablesApplied}`.
 * Every number is a tunable (tunables.red). Nothing here changes the legacy reads; these are additions that
 * sit on top of heat, danger, the district/gate checks and the observer lens.
 *
 *   spotDv        — Perception DV to pick you out of a crowd (from the heat band)
 *   threat        — low/moderate/high/extreme; high and up complements Facedown (+1)
 *   recognised    — the chance someone has heard of you; known on sight at a high Rep (RED core p.193)
 *   fitVerdict    — fits (+1 complementary to social skills) | even | stands out (per the GM's setting)
 *   observerStance— how a faction observer takes the read's archetype (ally / rival / neutral)
 *   dripClass     — the RED price category the visible outfit reads at
 *   disguiseRoll  — impersonation as an Acting roll: the parts, the complements, what the observer rolls
 *   concealment   — does clothing actually cover the concealed weapons and armour
 */

import { result, component } from "./explain.mjs";
import { getTunables, RED_PRICE_CATEGORIES } from "../config/tunables.mjs";
import { defenderHolds } from "./perception.mjs";

/** Social skills the fit complements (RED core, Complementary Skills). Rules text, not a dial. */
export const FIT_SKILLS = Object.freeze(["Persuasion", "Bribery", "Trading", "Conversation"]);

/** How "stands out" is applied (world setting). */
export const STANDS_OUT_MODES = Object.freeze({
  GM: "gm",           // the GM may raise the DV (RED has no flat style penalty) — default
  PENALTY: "penalty", // a flat −N to the fit skills
  DV_STEP: "dvStep",  // the DV of the fit skills rises by N
});

const HEAT_BANDS = ["COLD", "WARM", "HOT", "BLAZING"];
const THREAT_BANDS = ["low", "moderate", "high", "extreme"];

// ── Do people notice me? ─────────────────────────────────────────────────────

/**
 * Spot DV: the Perception check to pick this character out of a crowd.
 * @param {{level: string, value: number}} heat  the heat read (level COLD | WARM | HOT | BLAZING)
 */
export function spotDv(heat, tunables = getTunables()) {
  const table = tunables.red.spotDv;
  const band = HEAT_BANDS.includes(heat?.level) ? heat.level : "COLD";
  const dv = table[band];
  return {
    ...result({
      value: dv,
      label: `Spot DV ${dv}`,
      blurb: `Picking you out of a crowd is a DV ${dv} Perception check (${band.toLowerCase()} heat).`,
      components: [component("heat band", band, `heat ${heat?.value ?? 0}`)],
      tunablesApplied: { [`red.spotDv.${band}`]: dv },
    }),
    dv,
    band: band.toLowerCase(),
  };
}

/**
 * Threat: how much trouble the character reads as, in four bands; high and up complements Facedown.
 * @param {{value: number, tier: string}} danger  the danger read
 * @param {{cool: number, reputation: number}} socialStats
 */
export function threat(danger, socialStats = {}, tunables = getTunables()) {
  const T = tunables.red.threat;
  const band = THREAT_BANDS.includes(String(danger?.tier).toLowerCase()) ? String(danger.tier).toLowerCase() : "low";
  const idx = THREAT_BANDS.indexOf(band);
  const plus = idx >= T.facedownFromBand ? T.facedownBonus : 0;
  const facedownBase = (socialStats.cool ?? 0) + (socialStats.reputation ?? 0) + plus;
  return {
    ...result({
      value: idx,
      label: `Threat: ${band}`,
      blurb: plus
        ? `Looks like trouble: +${plus} to Facedown (COOL + Rep + 1d10 = ${facedownBase} + 1d10).`
        : `Facedown is COOL + Rep + 1d10 = ${facedownBase} + 1d10.`,
      components: [
        component("danger", danger?.value ?? 0, band),
        ...(plus ? [component("Facedown complement", plus, `threat ${band} or higher`)] : []),
      ],
      tunablesApplied: { "red.threat.facedownFromBand": T.facedownFromBand, "red.threat.facedownBonus": T.facedownBonus },
    }),
    band,
    plus,
    facedownBase,
  };
}

/**
 * Recognised: RED core p.193. On first meeting, roll 1d10; under your Rep and they've heard of you. At a high
 * enough Rep you're known on sight, which beats any outfit.
 * @param {number} rep  Reputation level (a cowardice rep still gets you recognised, for the wrong reasons)
 */
export function recognised(rep = 0, tunables = getTunables()) {
  const R = tunables.red.recognised;
  const level = Math.abs(Number(rep) || 0);
  const chance = Math.max(0, Math.min(1, (level - 1) / R.heardOfDie));
  const onSight = level >= R.onSightRep;
  return {
    ...result({
      value: onSight,
      label: onSight ? "Known on sight" : level > 1 ? `Heard of: ${Math.round(chance * 100)}%` : "Unknown",
      blurb: onSight
        ? `Rep ${level}: people know your face; the outfit won't hide who you are.`
        : level > 1
          ? `Rep ${level}: someone new has heard of you on a 1d10 roll under ${level} (${Math.round(chance * 100)}%).`
          : "Nobody's heard of you yet.",
      components: [component("Reputation", level, "actor")],
      tunablesApplied: { "red.recognised.onSightRep": R.onSightRep, "red.recognised.heardOfDie": R.heardOfDie },
    }),
    rep: level,
    chance,
    onSight,
    beatsOutfit: onSight,
  };
}

// ── Does it help or hurt my roll here? ──────────────────────────────────────

/**
 * How a faction observer takes a read archetype: their own people and allies → ally; rivals → rival.
 * @returns {"ally" | "rival" | "neutral"}
 */
export function observerStance({ readArchetypeKey, readFactionKeys = null, observerFactionKey, factions = {} }) {
  const obs = factions[observerFactionKey];
  if (!obs || (!readArchetypeKey && !readFactionKeys)) return "neutral";
  // A3: the factions actually read, when supplied; classic: every faction of the read type.
  const readFactions = readFactionKeys ? [...readFactionKeys] : Object.keys(factions).filter((k) => factions[k]?.archetype === readArchetypeKey);
  const rivals = new Set(obs.rivals ?? []);
  const allies = new Set(obs.allies ?? []);
  // Either side naming the other counts (the engine's rivalry semantics).
  if (readFactions.some((k) => rivals.has(k) || (factions[k]?.rivals ?? []).includes(observerFactionKey))) return "rival";
  if (readFactions.includes(observerFactionKey) || (!readFactionKeys && obs.archetype === readArchetypeKey) || readFactions.some((k) => allies.has(k))) return "ally";
  return "neutral";
}

/**
 * Fit verdict for one moment: the district, the venue's door rules and who's looking, each scored −1 / 0 / +1.
 * Any −1 means "stands out"; a positive total means "fits" (+1 complementary to the social skills); else "even".
 *
 * @param {object} ctx  every part is optional; a missing part simply doesn't vote
 * @param {{level?: string, styleScore?: number, name?: string}} [ctx.district]  districtFactionDanger level +
 *        districtStyleFit currentScore
 * @param {{status?: "green"|"yellow"|"red", name?: string, issues?: object[]}} [ctx.gate]  evaluateGate result
 * @param {{stance?: "ally"|"rival"|"neutral", label?: string}} [ctx.observer]
 * @param {string} [standsOutMode]  STANDS_OUT_MODES value (world setting)
 */
export function fitVerdict({ district = null, gate = null, observer = null } = {}, standsOutMode = STANDS_OUT_MODES.GM, tunables = getTunables()) {
  const F = tunables.red.fit;
  const votes = [];

  if (district) {
    const lvl = String(district.level ?? "NEUTRAL").toUpperCase();
    let v = 0;
    let why = "neutral ground";
    if (lvl === "HOSTILE") { v = -1; why = "the locals read you as the enemy"; }
    else if (lvl === "FRIENDLY") { v = 1; why = "you read as one of theirs"; }
    else if (lvl === "MIXED") { v = 0; why = "friends and enemies both"; }
    else if (Number.isFinite(district.styleScore)) {
      if (district.styleScore >= F.styleFitsAt) { v = 1; why = "your style suits the street"; }
      else if (district.styleScore <= F.styleOutAt) { v = -1; why = "your style clashes with the street"; }
      else why = "your style passes";
      if (district.toneNotes?.length) why += ` (${district.toneNotes.join(", ")})`;
    }
    votes.push({ part: "district", name: district.name ?? "district", vote: v, why });
  }
  if (gate?.status) {
    const v = gate.status === "red" ? -1 : gate.status === "green" ? 1 : 0;
    const why = gate.status === "red" ? "fails the door" : gate.status === "green" ? "passes the door" : "borderline at the door";
    votes.push({ part: "venue", name: gate.name ?? "venue", vote: v, why });
  }
  if (observer?.stance) {
    const v = observer.stance === "rival" ? -1 : observer.stance === "ally" ? 1 : 0;
    const why = observer.stance === "rival" ? "reads as a rival" : observer.stance === "ally" ? "reads as a friend" : "no strong feeling";
    votes.push({ part: "observer", name: observer.label ?? "observer", vote: v, why });
  }

  const total = votes.reduce((s, x) => s + x.vote, 0);
  const verdict = !votes.length ? "even" : votes.some((x) => x.vote < 0) ? "out" : total > 0 ? "fits" : "even";
  const plus = verdict === "fits" ? F.complementBonus : 0;
  const mode = Object.values(STANDS_OUT_MODES).includes(standsOutMode) ? standsOutMode : STANDS_OUT_MODES.GM;
  const minus = verdict === "out" && mode === STANDS_OUT_MODES.PENALTY ? F.standsOutPenalty : 0;
  const dvUp = verdict === "out" && mode === STANDS_OUT_MODES.DV_STEP ? F.dvStep : 0;

  const skills = FIT_SKILLS.join(", ");
  const blurb = verdict === "fits"
    ? `Your look fits: +${plus} to ${skills} here.`
    : verdict === "out"
      ? minus ? `You stand out: −${minus} to ${skills} here.`
        : dvUp ? `You stand out: ${skills} DVs rise by ${dvUp} here.`
          : "You stand out: the GM may raise the DV."
      : votes.length ? "Your look neither helps nor hurts here." : "No district, venue or observer set.";

  return {
    ...result({
      value: verdict,
      label: verdict === "fits" ? "Fits" : verdict === "out" ? "Stands out" : "Even",
      blurb,
      components: votes.map((x) => component(`${x.part}: ${x.name}`, x.vote, x.why)),
      tunablesApplied: { "red.fit": F, standsOutMode: mode },
    }),
    verdict,
    plus,
    minus,
    dvUp,
    skills: [...FIT_SKILLS],
    mode,
    votes,
  };
}

// ── What do they take me for (money) ────────────────────────────────────────

/**
 * The RED price category the visible outfit reads at: the average of its priciest visible pieces.
 * @param {{cost: number, covered?: boolean, name?: string}[]} pieces  worn clothing (collected.equippedClothing)
 * @param {number} [brandedCount]  pieces carrying a brand (styleData.brand or CPR system.brand)
 */
export function dripClass(pieces = [], brandedCount = 0, tunables = getTunables()) {
  const N = tunables.red.drip.topPieces;
  const visible = pieces.filter((p) => !p.covered && Number(p.cost) > 0).sort((a, b) => b.cost - a.cost);
  const top = visible.slice(0, N);
  const avg = top.length ? top.reduce((s, p) => s + p.cost, 0) / top.length : 0;
  let idx = -1;
  RED_PRICE_CATEGORIES.forEach((c, i) => { if (avg >= c.price) idx = i; });
  const cat = idx >= 0 ? RED_PRICE_CATEGORIES[idx] : null;
  return {
    ...result({
      value: idx,
      label: cat ? cat.label : "Nothing worth pricing",
      blurb: cat
        ? `Your visible pieces read as ${cat.label} (about ${Math.round(avg)}eb each${brandedCount ? `, ${brandedCount} branded` : ""}).`
        : "Nothing on show has a price worth reading.",
      components: [
        ...top.map((p) => component(p.name ?? "piece", p.cost, "visible piece")),
        ...(brandedCount ? [component("branded pieces", brandedCount, "brand")] : []),
      ],
      tunablesApplied: { "red.drip.topPieces": N },
    }),
    category: cat?.key ?? null,
    grade: idx + 1, // 0 = nothing, 1 = Cheap … 8 = Super Luxury
    average: Math.round(avg),
    branded: brandedCount,
  };
}

// ── Pass as someone ─────────────────────────────────────────────────────────

/**
 * Impersonation as a roll (RED has no Disguise skill; it's Acting, COOL). The disguiser's Acting roll sets the
 * DV; the observer beats it with Human Perception (EMP) to see who you are, or Perception (INT) to see through
 * the costume. A full set of the part's pieces complements the Acting roll (+1; complements don't stack).
 *
 * @param {object} p
 * @param {{cool, acting, wardrobeAndStyle, personalGrooming}} p.actor  the disguiser's effective stats
 * @param {{int, perception, emp, humanPerception}} [p.observer]
 * @param {"full"|"partial"|"none"|null} [p.uniformGrade]  soft-uniform match for the target group
 * @param {string} [p.asLabel]  who they're passing as
 */
/** How well an outfit matches the part, in words (the confidence bands are internal; nobody is "blown" by clothes alone). */
export const LOOK_WORDS = Object.freeze({ "DEEP COVER": "spot on", CONVINCING: "convincing", PASSABLE: "close enough", SUSPICIOUS: "a bit off", BLOWN: "nothing like them" });

export function disguiseRoll({ actor = {}, observer = null, uniformGrade = null, asLabel = null, look = null }, tunables = getTunables()) {
  const D = tunables.red.disguise;
  const actingBase = (actor.cool ?? 0) + (actor.acting ?? 0);
  const fullSet = uniformGrade === "full";
  const complement = fullSet ? D.fullSetBonus : 0; // complements don't stack: the best one applies
  // The look: how well the outfit reads as the part, as a modifier against the costume check (Perception) only.
  const lookMod = look ? (D.lookMods?.[look.label] ?? 0) : 0;
  const costumeTotal = actingBase + complement + lookMod;
  const optional = [
    { skill: "Wardrobe & Style", base: actor.wardrobeAndStyle ?? 0, note: "a good roll first gives +1 (GM's call)" },
    { skill: "Personal Grooming", base: actor.personalGrooming ?? 0, note: "a good roll first gives +1 (GM's call)" },
  ];
  const obs = observer
    ? {
        identity: (observer.emp ?? 0) + (observer.humanPerception ?? 0), // Human Perception: who you are
        costume: (observer.int ?? 0) + (observer.perception ?? 0),       // Perception: the costume
      }
    : null;
  return {
    ...result({
      value: actingBase + complement,
      label: `Acting ${actingBase + complement} + 1d10`,
      blurb: `${asLabel ? `Passing as ${asLabel}: ` : ""}roll Acting (COOL + Acting${complement ? ` + ${complement} full set` : ""} + 1d10); the result is the DV to see through you.${lookMod ? ` Against the costume (Perception) the look counts ${lookMod > 0 ? "+" : ""}${lookMod}.` : ""}`,
      components: [
        component("COOL", actor.cool ?? 0, "stat"),
        component("Acting", actor.acting ?? 0, "skill"),
        ...(complement ? [component("full set of the part's pieces", complement, "complement")] : []),
        ...(lookMod ? [component(`the look: ${LOOK_WORDS[look.label] ?? String(look.label).toLowerCase()} (vs Perception)`, lookMod, "look")] : []),
      ],
      tunablesApplied: { "red.disguise.fullSetBonus": D.fullSetBonus, ...(look ? { [`red.disguise.lookMods.${look.label}`]: lookMod } : {}) },
    }),
    actingBase,
    complement,
    total: actingBase + complement,
    costumeTotal,
    lookMod,
    look: look ? { ...look, mod: lookMod, word: LOOK_WORDS[look.label] ?? String(look.label).toLowerCase() } : null,
    fullSet,
    asLabel,
    optionalComplements: optional,
    observer: obs,
    // RED: the observer must BEAT your Acting roll (ties go to you). Odds against each of their checks.
    odds: obs ? {
      identity: defenderHolds(actingBase + complement, obs.identity),
      costume: defenderHolds(costumeTotal, obs.costume),
      worst: Math.min(defenderHolds(actingBase + complement, obs.identity), defenderHolds(costumeTotal, obs.costume)),
    } : null,
  };
}

/**
 * Concealment: a concealed weapon or armour piece needs a garment over it. An open jacket "prints" (it shows
 * through); no covering layer at all means it isn't really hidden. Spotting it is opposed Conceal/Reveal Object
 * (INT) — the carrier's roll against the looker's.
 *
 * @param {object} p
 * @param {{id, name}[]} p.concealed    collected.weapons.concealed + collected.armor.concealed
 * @param {object[]} p.worn             visibility.items (layer, regions, effectiveCoverage, wearMode, name)
 * @param {{int, concealReveal}} [p.carrier]
 */
export function concealment({ concealed = [], worn = [], carrier = {} }, tunables = getTunables()) {
  const C = tunables.red.conceal;
  const covers = worn.filter((w) =>
    (w.layer ?? 0) >= C.coverLayerMin &&
    (w.regions ?? []).some((r) => r === "torso" || r === "waist") &&
    w.coverage && w.coverage !== "none");
  // Design pass 2: the cut matters. A loose or oversized layer hides what's under it even worn open; a skin-tight or
  // slim one shows the outline even closed. (Lists are tunables; empty them to ignore fit.)
  const loose = new Set(C.looseFits ?? []);
  const tight = new Set(C.tightFits ?? []);
  const closed = covers.filter((w) =>
    !tight.has(w.fit) &&
    ((w.wearMode !== "open" && w.effectiveCoverage !== "none") || (loose.has(w.fit) && w.coverage !== "none")));
  const tooTight = covers.filter((w) => tight.has(w.fit) && w.wearMode !== "open");
  const status = closed.length ? "hidden" : covers.length ? "prints" : "exposed";
  const base = (carrier.int ?? 0) + (carrier.concealReveal ?? 0);
  const items = concealed.map((c) => ({ id: c.id, name: c.name, status }));
  const openCovers = covers.filter((w) => !closed.includes(w) && w.wearMode === "open" && !tight.has(w.fit)).map((w) => ({ id: w.id, name: w.name }));
  const label = !items.length ? "Nothing concealed" : status === "hidden" ? "Hidden under clothes" : status === "prints" ? "Prints through an open layer" : "Nothing covering it";
  return {
    ...result({
      value: status,
      label,
      blurb: !items.length
        ? "You're not hiding anything."
        : status === "hidden"
          ? `Covered by ${closed.map((w) => w.name).join(", ")}. Spotting it: their Conceal/Reveal Object vs yours (INT + skill ${base} + 1d10).`
          : status === "prints"
            ? tooTight.length && tooTight.length === covers.length
              ? `Your ${tooTight.map((w) => w.name).join(", ")} is cut too close, so the outline shows. Something looser would hide it.`
              : `Your ${covers.map((w) => w.name).join(", ")} is open, so it prints. Close it, or it's easy to spot.`
            : "No jacket or coat over it: anyone looking can see it.",
      components: [
        ...closed.map((w) => component(w.name, 1, "covers")),
        ...covers.filter((w) => !closed.includes(w)).map((w) => component(w.name, 0, "open")),
      ],
      tunablesApplied: { "red.conceal.coverLayerMin": C.coverLayerMin, "red.conceal.looseFits": C.looseFits, "red.conceal.tightFits": C.tightFits },
    }),
    status: items.length ? status : "none",
    items,
    openCovers, // open layers that would hide it if closed (Wardrobe: "Close the …")
    carrierBase: base,
  };
}
