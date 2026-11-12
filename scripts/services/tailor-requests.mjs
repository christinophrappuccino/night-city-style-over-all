/**
 * services/tailor-requests.mjs — players' Tailor work waits for the GM (design pass 2, GM decision 2026-11-11).
 *
 * With the "GM approves Tailor work" setting on, a player's "Send to the GM" in the Tailor posts a chat card
 * whispered to the GM and the player. The card carries the requested work in its flags; the GM's Approve runs the
 * same pure transform the Tailor uses (services/tailor.mjs applyTailorOps) against the item as it is THEN, writes it
 * through the shared safe write, and updates the card in place to DONE. Turn down marks it TURNED DOWN.
 * Only the GM sees the buttons, and the GM's client re-checks the status so a card can't be approved twice.
 */

import { MODULE_ID } from "../constants.mjs";
import { updateStyleData } from "../data/flags.mjs";
import { dualReadStyleData } from "../data/sc-keys.mjs";
import { applyTailorOps } from "./tailor.mjs";
import { renderTpl, onChatMessageRender } from "../compat.mjs";

const TPL = `modules/${MODULE_ID}/templates/chat/tailor-request.hbs`;
const FLAG = "tailorRequest";
const STAMP = {
  pending: { word: "WAITING", kind: "amber", sm: true },
  done: { word: "DONE", kind: "ok", sm: true },
  declined: { word: "TURNED DOWN", kind: "hot", sm: true },
};

const cardData = (req, status) => ({
  itemName: req.itemName, itemImg: req.itemImg, ownerName: req.ownerName, requester: req.requesterName,
  parts: req.parts ?? [], stamp: STAMP[status],
  pending: status === "pending", done: status === "done", declined: status === "declined",
});

/**
 * Post a player's Tailor work for the GM to approve.
 * @param {object} p
 * @param {object} p.item     the garment
 * @param {object} p.ops      applyTailorOps input (colors, fit, condition, addModifications, counterfeitBrand)
 * @param {string[]} p.parts  the plain-words summary the player saw ("retailor to slim", …)
 */
export async function requestTailorWork({ item, ops, parts }) {
  const req = {
    itemUuid: item.uuid, itemName: item.name, itemImg: item.img,
    ownerName: item.parent?.name ?? item.name,
    requesterId: game.user.id, requesterName: game.user.name,
    ops, parts, status: "pending",
  };
  const gms = (game.users?.contents ?? []).filter((u) => u.isGM).map((u) => u.id);
  return ChatMessage.create({
    content: await renderTpl(TPL, cardData(req, "pending")),
    speaker: item.parent ? ChatMessage.getSpeaker({ actor: item.parent }) : ChatMessage.getSpeaker(),
    whisper: [...new Set([...gms, game.user.id])],
    flags: { [MODULE_ID]: { [FLAG]: req } },
  });
}

async function settle(message, status) {
  const req = message.getFlag(MODULE_ID, FLAG);
  if (!req || req.status !== "pending") { ui.notifications?.info("That request has already been settled."); return; }
  if (status === "done") {
    const item = await fromUuid(req.itemUuid);
    if (!item) { ui.notifications?.warn(`${req.itemName} isn't there any more.`); return; }
    const current = dualReadStyleData(item).styleData ?? {};
    const { styleData, changes } = applyTailorOps(current, req.ops ?? {});
    if (changes.length) await updateStyleData(item, styleData);
    ui.notifications?.info(changes.length ? `${item.name} tailored (${changes.join(", ")}).` : `${item.name} needed no work.`);
  }
  await message.update({
    content: await renderTpl(TPL, cardData(req, status)),
    [`flags.${MODULE_ID}.${FLAG}.status`]: status,
  });
}

/** Bind the card's buttons; only the GM gets them. */
export function registerTailorRequests() {
  onChatMessageRender((message, $html) => {
    if (!message.getFlag?.(MODULE_ID, FLAG)) return;
    if (game.user?.isGM) $html.find(".ncsoa-player-only").remove();
    else { $html.find(".ncsoa-gm-only").remove(); return; }
    $html.find("[data-action='ncsoa-tailor-approve']").on("click", (e) => { e.currentTarget.disabled = true; settle(message, "done"); });
    $html.find("[data-action='ncsoa-tailor-decline']").on("click", (e) => { e.currentTarget.disabled = true; settle(message, "declined"); });
  });
}
