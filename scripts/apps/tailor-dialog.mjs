/**
 * tailor-dialog.mjs — the Tailor (M6.7, guide §15.1): customize a garment.
 *
 * Launched from the Wardrobe (scissors on a layer) or the item Style tab's "Make and condition" bar.
 * Design pass 2 (2026-11-11): laid out as a job list — recolour · retailor · repair or distress · modify ·
 * fake a label — with a running summary of the work and, for the GM, where it goes (this item or a
 * "(modified)" copy; players don't mint free clothes). Wears the CPR sheet look unless the "Item Style tab look"
 * setting says Night City.
 *
 * The transform itself is services/tailor.mjs (pure); writes go through the shared deletion-safe updateStyleData.
 * Spec: SC-Module-Architecture-Guide.md §15.1, §13.4, §5.2.
 */

import { MODULE_ID, SETTINGS, FITS, FIT_LABELS, CONDITIONS } from "../constants.mjs";
import { updateStyleData } from "../data/flags.mjs";
import { dualReadStyleData } from "../data/sc-keys.mjs";
import { applyTailorOps, modificationChoices } from "../services/tailor.mjs";
import { humanize } from "../config/style-tab-schema.mjs";
import { getEngineConfig } from "../services/engine-config.mjs";
import { esc } from "../compat.mjs";
import { enhancePickers } from "./components/picker.mjs";
import { requestTailorWork } from "../services/tailor-requests.mjs";

const segHtml = (name, options, current) =>
  `<span class="ist-seg" data-tl-seg="${name}">` +
  options.map(([label, value]) => `<button type="button" data-value="${value}" class="${value === current ? "on" : ""}">${esc(label)}</button>`).join("") +
  `</span><input type="hidden" name="${name}" value="${current ?? ""}"/>`;

/**
 * Open the Tailor for an item. Resolves true when something was applied.
 * @param {object} item   a CPR clothing/gear item document
 * @param {object} [opts]
 * @param {() => void} [opts.onApplied]  re-render callback for the launching app
 */
export async function openTailorDialog(item, { onApplied } = {}) {
  if (!item?.isOwner) {
    ui.notifications?.warn("You don't own that garment.");
    return false;
  }
  const isGM = !!game.user?.isGM;
  const current = dualReadStyleData(item).styleData ?? {};
  const have = new Set(current.modifications ?? []);
  const brands = Object.entries(getEngineConfig().brands?.BRANDS ?? {})
    .map(([k, v]) => ({ k, label: v?.label || humanize(k) })).sort((a, b) => a.label.localeCompare(b.label));
  const cprLook = (() => { try { return game.settings.get(MODULE_ID, SETTINGS.ITEM_TAB_LOOK) !== "nightCity"; } catch { return true; } })();
  // GM decision 2026-11-11: players' work goes to the GM as a request (setting "The GM approves Tailor work").
  const needsApproval = !isGM && (() => { try { return game.settings.get(MODULE_ID, SETTINGS.TAILOR_APPROVAL) !== false; } catch { return true; } })();
  const c1 = current.colors?.primary ?? "#141414";
  const c2 = current.colors?.accent ?? "#b90202";
  const now = (v, labels) => (v ? `now ${(labels?.[v] ?? humanize(v)).toLowerCase()}` : "not set");
  const modList = modificationChoices();

  const mods = modList.map(({ key, label, mechanics }) => {
    const owned = have.has(key);
    const what = mechanics.startsWith("flavor") ? "" : mechanics.replace(/ read/g, "").replace("armor", "armour");
    return `<button type="button" class="soa-cut ist-chip ${owned ? "have" : ""}" data-tl-mod="${key}" ${owned ? "disabled" : ""}>` +
      `${esc(label)}${owned ? " ✓" : ""}${what ? `<small>${esc(what)}</small>` : ""}</button>`;
  }).join("");

  const job = (title, note, body) =>
    `<div class="soa-cut tl-job"><div class="tl-jh"><b>${title}</b><span>${note}</span></div><div class="tl-jb">${body}</div></div>`;

  const content =
    `<div class="ncsoa-tailor">` +
    `<p class="tl-intro">Pick the work on <b>${esc(item.name)}</b>. ${needsApproval ? "The GM approves it before it's done." : "Each change updates how it reads."}</p>` +
    job("Recolour", current.colors?.primary ? "has its own colours" : "no colours set",
      `<input type="color" name="t-c1" value="${c1}" title="Main colour"/><input type="color" name="t-c2" value="${c2}" title="Accent colour"/>`) +
    job("Retailor", now(current.fit, FIT_LABELS), segHtml("t-fit", FITS.map((f) => [FIT_LABELS[f] ?? humanize(f), f]), null)) +
    job("Repair or distress", now(current.condition), segHtml("t-cond", CONDITIONS.map((c) => [humanize(c), c]), null)) +
    job("Modify", "each one shows what it does", mods) +
    job("Fake a label", "stamps a brand it doesn't carry; reads as counterfeit up close",
      `<select name="t-fake" data-search="Find a brand…" data-icon="fa-tag"><option value="">No fake label</option>` +
      brands.map((b) => `<option value="${b.k}">${esc(b.label)}</option>`).join("") + `</select>`) +
    (isGM ? job("GM: where the work goes", "", segHtml("t-mode", [["Change this one", "edit"], ["Make a modified copy", "copy"]], "edit")) : "") +
    `<p class="tl-sum"><b>No work chosen yet.</b></p>` +
    `</div>`;

  const readForm = ($h) => {
    const v = (n) => $h.find(`[name='${n}']`).val();
    const recolour = v("t-c1") !== c1 || v("t-c2") !== c2;
    return {
      colors: recolour ? { primary: v("t-c1"), accent: v("t-c2") } : null,
      fit: v("t-fit") || null,
      condition: v("t-cond") || null,
      addModifications: $h.find("[data-tl-mod].on").map((_, el) => el.dataset.tlMod).get(),
      counterfeitBrand: v("t-fake") || null,
      mode: v("t-mode") || "edit",
    };
  };
  const summarise = (f) => {
    const parts = [];
    if (f.colors) parts.push("recolour");
    if (f.fit) parts.push(`retailor to ${(FIT_LABELS[f.fit] ?? f.fit).toLowerCase()}`);
    if (f.condition) parts.push(f.condition === "pristine" ? "repair" : `make it ${f.condition}`);
    for (const m of f.addModifications) parts.push(`add ${(modList.find((x) => x.key === m)?.label ?? m).toLowerCase()}`);
    if (f.counterfeitBrand) parts.push(`fake ${brands.find((b) => b.k === f.counterfeitBrand)?.label ?? f.counterfeitBrand} label`);
    return parts;
  };

  const form = await Dialog.prompt({
    options: { classes: ["dialog", "ncsoa", ...(cprLook ? ["soa-cpr-look"] : [])], width: 520 },
    title: `Tailor: ${item.name}`,
    content,
    label: needsApproval ? "Send to the GM" : "Do the work",
    rejectClose: false,
    render: (html) => {
      const $h = html instanceof jQuery ? html : $(html);
      const refresh = () => {
        const parts = summarise(readForm($h));
        $h.find(".tl-sum").html(parts.length ? `<b>${parts.length} change${parts.length === 1 ? "" : "s"}:</b> ${esc(parts.join(", "))}` : "<b>No work chosen yet.</b>");
      };
      $h.find("[data-tl-seg] > button").on("click", (ev) => {
        const b = ev.currentTarget; const segEl = b.parentElement; const name = segEl.dataset.tlSeg;
        const was = b.classList.contains("on");
        segEl.querySelectorAll("button").forEach((x) => x.classList.remove("on"));
        if (!was || name === "t-mode") b.classList.add("on");
        $h.find(`[name='${name}']`).val(b.classList.contains("on") ? b.dataset.value : name === "t-mode" ? "edit" : "");
        refresh();
      });
      $h.find("[data-tl-mod]").on("click", (ev) => { ev.currentTarget.classList.toggle("on"); refresh(); });
      $h.find("input, select").on("change input", refresh);
      enhancePickers($h);
    },
    callback: (html) => readForm(html instanceof jQuery ? html : $(html)),
  });
  if (!form) return false;

  if (needsApproval) {
    const parts = summarise(form);
    if (!parts.length) { ui.notifications?.info("No work chosen; nothing was sent."); return false; }
    const { colors, fit, condition, addModifications, counterfeitBrand } = form;
    await requestTailorWork({ item, ops: { colors: colors ?? undefined, fit: fit ?? undefined, condition: condition ?? undefined, addModifications, counterfeitBrand: counterfeitBrand ?? undefined }, parts });
    ui.notifications?.info("Sent to the GM. The work happens when they approve it.");
    return false;
  }

  const { styleData, changes } = applyTailorOps(current, {
    colors: form.colors ?? undefined,
    fit: form.fit ?? undefined,
    condition: form.condition ?? undefined,
    addModifications: form.addModifications,
    counterfeitBrand: form.counterfeitBrand ?? undefined,
  });
  if (!changes.length) {
    ui.notifications?.info("No work chosen; the piece leaves the shop as it came in.");
    return false;
  }

  if (form.mode === "copy" && isGM) {
    const data = item.toObject();
    delete data._id;
    data.name = `${item.name} (modified)`;
    const created = item.parent
      ? await item.parent.createEmbeddedDocuments("Item", [data])
      : await Item.createDocuments([data]);
    const copy = created[0];
    await updateStyleData(copy, styleData);
    ui.notifications?.info(`Tailored a copy: ${copy.name} (${changes.join(", ")}).`);
  } else {
    await updateStyleData(item, styleData);
    ui.notifications?.info(`${item.name} tailored (${changes.join(", ")}).`);
  }
  onApplied?.();
  return true;
}
