/**
 * chat-cards.mjs — themed chat cards (M7.4, guide §6 M7).
 *
 * The live layer's persistent surface: whispered, collapsible, Night-City-themed
 * cards. Builders render a chat template and create the ChatMessage with the
 * right whisper routing (owners + GM by default — a verdict is the player's
 * business, not the table's).
 *
 * Cards:
 *  · gate verdict (§14.8 / M7.5) — green/yellow/red + the gate's issue list;
 *  · style read (§16.1–16.2 / M7.6) — perception-gated tiered read;
 *  · lookbook (§16.4 / M9.3d) — the PUBLIC fit pic: slot layout + brand tags
 *    + the headline read, with a quick-read button (§16.3) in the footer.
 *
 * Spec: SC-Module-Architecture-Guide.md §6 M7, §16.
 */

import { MODULE_ID, VERDICTS } from "../constants.mjs";
import * as cpr from "../data/cpr-adapter.mjs";
import { CLOTHING_SLOTS } from "../engine/collect.mjs";
import { composeHeadline } from "../engine/headline.mjs";
import { formatStyleName } from "../engine/recommendations.mjs";
import { dualReadStyleData } from "../data/sc-keys.mjs";
import { humanize } from "../config/style-tab-schema.mjs";
import { computeActorReads } from "./style-reads.mjs";
import { getEngineConfig } from "./engine-config.mjs";
import { fireApiHook, API_HOOKS } from "../api-hooks.mjs";
import { iconFor } from "./icon-color.mjs";
import { redD10, redD10Distribution } from "../engine/perception.mjs";
import { renderTpl } from "../compat.mjs";

const TPL = (name) => `modules/${MODULE_ID}/templates/chat/${name}.hbs`;

const DOOR_STAMP = { green: VERDICTS.letIn, yellow: VERDICTS.flagged, red: VERDICTS.turnedAway };
/** How deep a read went, as a stamp plus one plain line. */
const READ_STAMP = {
  full: { word: "READ FULLY", kind: "ok", line: "You see all of it." },
  partial: { word: "PARTLY", kind: "amber", line: "You catch most of it." },
  minimal: { word: "A GLIMPSE", kind: "even", line: "Only the surface reads." },
  none: { word: "NOTHING", kind: "hot", line: "Just another face in the crowd." },
};

/** Chance an observer with `base` + RED d10 fails to beat `dv` (a tie holds), as a whole percent. */
function holdsAgainst(dv, base) {
  let p = 0;
  for (const [t, pr] of redD10Distribution()) if (base + t <= dv) p += pr;
  return Math.round(p * 100);
}

/** Whisper targets: the actor's owners + every GM. */
function ownersAndGM(actor) {
  const ids = new Set((game.users?.contents ?? []).filter((u) => u.isGM).map((u) => u.id));
  for (const u of game.users?.contents ?? []) {
    if (actor?.testUserPermission?.(u, "OWNER")) ids.add(u.id);
  }
  return [...ids];
}

async function postCard(template, data, { actor, whisper, flavor } = {}) {
  const content = await renderTpl(template, data);
  return ChatMessage.create({
    content,
    speaker: actor ? ChatMessage.getSpeaker({ actor }) : ChatMessage.getSpeaker(),
    whisper: whisper ?? (actor ? ownersAndGM(actor) : []),
    flavor,
  });
}

/**
 * Scene-gate verdict card (M7.5): whispered to the actor's owners + GM.
 * @param {object} p
 * @param {object} p.actor      the judged actor
 * @param {string} p.gateName   gate display name
 * @param {string} [p.gateNotes] dress-code notes shown under the verdict
 * @param {{status:string, issues:{msg:string, severity:string}[]}} p.verdict evaluateGate() output
 */
export { postDisguiseRoll };

/**
 * R3: passing as someone, rolled with RED's d10 (a 10 explodes, a 1 fumbles). The total is the DV an observer
 * must beat with Human Perception or Perception. Whispered to the owner and the GM.
 * @param {object} p
 * @param {object} p.actor
 * @param {object} p.roll  computeDisguiseRoll output (services/red-context.mjs)
 */
async function postDisguiseRoll({ actor, roll }) {
  const first = await new Roll("1d10").evaluate();
  const second = first.total === 10 || first.total === 1 ? await new Roll("1d10").evaluate() : null;
  const die = redD10(first.total, second?.total ?? null);
  const dieText = second ? `1d10 (${first.total}${die.crit === "success" ? "+" : "−"}${second.total})` : `1d10 (${first.total})`;
  const total = roll.total + die.total;
  const obs = roll.observer;
  const costumeDV = total + (roll.lookMod || 0);
  const holds = obs ? Math.min(holdsAgainst(total, Number(obs.identity) || 0), holdsAgainst(costumeDV, Number(obs.costume) || 0)) : null;
  return postCard(TPL("disguise-roll"), {
    actorName: actor.name, actorImg: actor.img,
    as: roll.asLabel ?? "someone", base: roll.actingBase, complement: roll.complement,
    dieText, total, crit: die.crit === "success" ? "Critical success: the 10 exploded." : die.crit === "failure" ? "Critical failure: the 1 cost you." : null,
    critKind: die.crit ?? null,
    observer: obs, holdPct: holds,
    costumeDV: roll.lookMod ? costumeDV : null, look: roll.look ? `${roll.look.word} (${roll.look.mod > 0 ? "+" : ""}${roll.look.mod})` : null,
  }, { actor });
}

export function postGateVerdict({ actor, gateName, gateNotes, verdict }) {
  const status = verdict.status;
  const label = (DOOR_STAMP[status] ?? VERDICTS.flagged).word;
  const issues = (verdict.issues ?? []).filter((i) => i.severity !== "green"); // drop the engine's "all clear" line
  const MARK = { red: { icon: "fa-xmark", cls: "no" }, yellow: { icon: "fa-triangle-exclamation", cls: "amb" }, green: { icon: "fa-check", cls: "yes" } };
  const checks = (verdict.checks ?? []).map((c) => ({ ...c, ...MARK[c.severity] }));
  const reds = issues.filter((i) => i.severity === "red").length;
  fireApiHook(API_HOOKS.GATE_VERDICT, { actor, gateName, verdict });
  return postCard(TPL("gate-verdict"), {
    actorName: actor.name,
    actorImg: actor.img,
    gateName,
    gateNotes,
    status,
    label,
    stamp: { ...(DOOR_STAMP[status] ?? VERDICTS.flagged), sm: true },
    issues,
    checks,
    hasChecks: checks.length > 0,
    hasIssues: issues.length > 0,
    issueLine: reds ? `Turned away: ${reds} thing${reds === 1 ? "" : "s"} the door won't take` : `Gets in, but the door notices ${issues.length} thing${issues.length === 1 ? "" : "s"}`,
  }, { actor });
}

/**
 * Tiered style-read card (M7.6): whispered to the SCANNER's user(s) + GM.
 * @param {object} p
 * @param {object} p.scanner   scanning actor (speaker)
 * @param {object} p.target    scanned actor
 * @param {string} p.tier      "none"|"minimal"|"partial"|"full"
 * @param {object} p.roll      {total, formula} display values
 * @param {object} p.read      tier-gated read fields (built by the caller)
 * @param {string[]} [p.whisper] explicit whisper user ids
 */
/**
 * Lookbook card (§16.4, M9.3d): a shareable "fit pic" — the CURRENT committed
 * outfit in slot layout with brand tags, plus the headline read. PUBLIC by
 * design (it's a social artifact for the table); the footer's quick-read
 * button gives any viewer their own §16.3 whispered read of the look.
 * Slot icons ride the §9.1 inline recolor (M9.4c) when a colorway is authored.
 */
export async function postLookbook(actor, { config = getEngineConfig() } = {}) {
  const reads = computeActorReads(actor, { config });
  const itemById = new Map(cpr.getItems(actor).map((i) => [i.id, i]));
  const brands = config.brands?.BRANDS ?? {};

  const slots = await Promise.all(CLOTHING_SLOTS
    .filter((s) => reads.collected.parts[s]?.worn)
    .map(async (s) => {
      const p = reads.collected.parts[s];
      const item = p.id ? itemById.get(p.id) : null;
      const sd = item ? dualReadStyleData(item).styleData : null;
      // §9.1 — the fit pic shows the colorway: inline-recolored icon when authored.
      const icon = item ? await iconFor(item, { always: true }) : null;
      return {
        label: humanize(s),
        name: p.name,
        img: icon?.src || p.img,
        brand: sd?.brand ? (brands[sd.brand]?.label ?? humanize(sd.brand)) : null,
        style: p.style ? formatStyleName(p.style) : null,
      };
    }));

  const headline = composeHeadline({ vibes: reads.vibes, archetypes: reads.archetypes, heat: reads.heat });
  fireApiHook(API_HOOKS.LOOKBOOK_SHARED, { actor });
  return postCard(TPL("lookbook"), {
    actorId: actor.id,
    actorName: actor.name,
    actorImg: actor.img,
    grade: reads.styleRating.tier?.grade ?? null,
    tierName: reads.styleRating.tier?.name ?? null,
    headline: headline.text,
    vibe: reads.vibes.descriptor || null,
    tier: `${reads.styleRating.tier?.name ?? ""} ${reads.styleRating.tier?.grade ?? ""}`.trim(),
    drip: reads.dripRating.rating,
    cohesion: reads.cohesion.word ?? reads.cohesion.label,
    worth: Number(reads.collected?.totalCost ?? 0).toLocaleString(),
    slots,
    hasSlots: slots.length > 0,
  }, { actor, whisper: [] }); // [] = public — the whole table sees the fit
}

export function postStyleRead({ scanner, target, tier, roll, read, whisper }) {
  return postCard(TPL("style-read"), {
    scannerName: scanner?.name ?? "Someone",
    targetName: target.name,
    targetImg: target.img,
    tier,
    tierLabel: (READ_STAMP[tier] ?? READ_STAMP.minimal).word,
    tierLine: (READ_STAMP[tier] ?? READ_STAMP.minimal).line,
    stamp: { word: (READ_STAMP[tier] ?? READ_STAMP.minimal).word, kind: (READ_STAMP[tier] ?? READ_STAMP.minimal).kind, sm: true },
    roll,
    read,
    isNone: tier === "none",
    isFull: tier === "full",
  }, { actor: scanner, whisper });
}
