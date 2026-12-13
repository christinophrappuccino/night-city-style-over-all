/**
 * cpr-adapter.mjs — the ONLY place that reads cyberpunk-red-core data paths.
 *
 * The CPR Adapter Rule (guide §4.1): every read of a `cyberpunk-red-core` field
 * (`system.equipped`, `system.style`, `system.price.market`, stat/role paths, …)
 * goes through here. When the system moves a field, we fix one file.
 *
 * Pure field access only — accepts CPR documents (actor/item) and returns plain
 * values. No `game.*`, no `ui.*`. Verified against cyberpunk-red-core V12
 * DataModels (clothing/cyberware/equippable/valuable mixins) and the play-tested
 * paths in stylechecker2_0_Phase82.js.
 *
 * Spec: SC-Module-Architecture-Guide.md §4.1 (CPR Adapter Rule), §5
 */

// ---- enums / literals (verified against equippable-schema, clothing-datamodel) ----

/** Equipped-state values (system.equipped StringField; initial "owned"). */
export const EQUIP = Object.freeze({
  EQUIPPED: "equipped",
  CARRIED: "carried",
  OWNED: "owned",
});

/** Item types this module cares about (CPR Item.types subset). */
export const ITEM_TYPE = Object.freeze({
  CLOTHING: "clothing",
  CYBERWARE: "cyberware",
  WEAPON: "weapon",
  ARMOR: "armor",
  AMMO: "ammo",
  GEAR: "gear",
  ROLE: "role",
  SKILL: "skill",
  DRUG: "drug",
  ITEM: "item",
  CRITICAL_INJURY: "criticalInjury",
});

/** Actor types that wear clothes and get read (CPR Actor.types: character, mook, blackIce, container, demon). */
export const PERSON_ACTOR_TYPES = Object.freeze(["character", "mook"]);
export const isPersonActor = (actor) => PERSON_ACTOR_TYPES.includes(actor?.type);

// ---- generic item ----------------------------------------------------------

export const getType = (item) => item?.type ?? null;
export const isType = (item, type) => item?.type === type;

/** Equipped state string: "equipped" | "carried" | "owned" | null. */
export const getEquipState = (item) => item?.system?.equipped ?? null;
export const isEquipped = (item) => getEquipState(item) === EQUIP.EQUIPPED;
export const isCarried = (item) => getEquipState(item) === EQUIP.CARRIED;

/** Embedded-document update record that sets an item's equip state (the ONE place
 *  the `system.equipped` WRITE path lives — Wardrobe commit, M6). */
export const equipUpdateRecord = (item, state) => ({ _id: item.id, "system.equipped": state });

/** Plain-data copy of an item's system block (DataModel-aware) — for building
 *  hypothetical-set shims without touching the document. */
export const getSystemData = (item) =>
  structuredClone(item?.system?.toObject?.() ?? item?.system ?? {});

// ---- clothing --------------------------------------------------------------

/** CPR's own brand text on an item (system.brand), or null. */
export const getBrandName = (item) => {
  const b = item?.system?.brand;
  return typeof b === "string" && b.trim() ? b.trim() : null;
};

/** CPR clothing style key (system.style; one of STYLE_KEYS). */
export const getClothingStyle = (item) => item?.system?.style ?? null;
/** CPR clothing slot ("jacket", "hat", "glasses", …) from system.type. */
export const getClothingSlot = (item) => item?.system?.type ?? null;
/** Market price in eurobucks (system.price.market). */
export const getPrice = (item) => item?.system?.price?.market ?? 0;

/** CPR clothing types (system.type on a clothing item). */
export const CLOTHING_TYPES = Object.freeze(["top", "jacket", "bottoms", "footwear", "hats", "glasses", "mirrorshades", "contactLenses", "jewelry"]);

/**
 * The CPR clothing type a piece files under when its author didn't name one (clothing drops, 2026-12-13). CPR has
 * nine types; anything without its own (gloves, belts, bags, scarves…) is an accessory, which CPR calls jewelry.
 */
export const SLOT_CPR_TYPE = Object.freeze({
  hat: "hats", hood: "hats", veil: "hats", mask: "hats", respirator: "hats",
  glasses: "glasses", eyepatch: "glasses", mirrorshades: "mirrorshades", contacts: "contactLenses",
  undershirt: "top", shirt: "top", overshirt: "top", bra: "top", bodysuit: "top", dress: "top", robe: "top", sari: "top",
  vest: "jacket", jacket: "jacket", coat: "jacket", cloak: "jacket", cape: "jacket",
  pants: "bottoms", skirt: "bottoms", kilt: "bottoms", shorts: "bottoms", leggings: "bottoms", legwarmers: "bottoms",
  hakama: "bottoms", underwear: "bottoms",
  socks: "footwear", shoes: "footwear", boots: "footwear",
});
export const cprTypeForSlot = (scSlot) => SLOT_CPR_TYPE[scSlot] ?? "jewelry";

/**
 * A new CPR clothing item's document data (clothing drops, 2026-12-13). Only the fields this module sets; CPR's data
 * model fills in the rest when the item loads.
 */
export const clothingItemData = ({ name, img, cprType, style, price, brand = null, description = "" }) => ({
  name,
  type: ITEM_TYPE.CLOTHING,
  img,
  system: {
    description: { value: description },
    type: cprType,
    style,
    ...(brand ? { brand } : {}),
    price: { market: price },
    equipped: EQUIP.OWNED,
  },
});

// ---- shops (2026-12-13: shops are CPR's own container actors) ----------------

/** CPR's container actor type, and the container-type flag its sheet sets ("shop" | "loot" | "stash" | "custom"). */
export const CONTAINER_TYPE = "container";
const CONTAINER_KIND_FLAG = "container-type";

/** Is this actor a CPR container set up as a shop? */
export const isCprShop = (actor) =>
  actor?.type === CONTAINER_TYPE && (actor.getFlag?.(game.system.id, CONTAINER_KIND_FLAG) ?? actor.flags?.[game.system.id]?.[CONTAINER_KIND_FLAG]) === "shop";

/** The world's CPR shops. */
export const cprShops = () => (game.actors?.contents ?? []).filter(isCprShop);

/**
 * Make a new CPR shop: a container actor set up through CPR's own setContainerType("shop"), so CPR's shop rules
 * (players buy and sell, its ownership and token defaults) stay CPR's. CPR's container create() doesn't return the
 * actor, so it is made with a known id and looked up.
 */
export async function createCprShop(name, { img = null, folder = null } = {}) {
  const id = foundry.utils.randomID();
  const ActorClass = getDocumentClass("Actor");
  await ActorClass.create({ _id: id, name, type: CONTAINER_TYPE, ...(img ? { img } : {}), ...(folder ? { folder } : {}) }, { keepId: true });
  const actor = game.actors.get(id);
  if (actor && !isCprShop(actor)) await actor.setContainerType?.("shop");
  return actor ?? null;
}

/** An item's document data for a shop shelf: a copy, owned not equipped, at the given price. */
export function shelfItemData(item, price) {
  const data = item.toObject();
  delete data._id;
  data.system = { ...data.system, equipped: EQUIP.OWNED, price: { ...(data.system?.price ?? {}), market: price } };
  if (item.pack) data._stats = { ...(data._stats ?? {}), compendiumSource: item.uuid }; // "where it came from"
  return data;
}

// ---- cyberware -------------------------------------------------------------

/** Installed state. CPR default is true; treat only explicit false as not-installed. */
export const isCyberwareInstalled = (item) => item?.system?.isInstalled !== false;
export const isCyberwareFoundational = (item) => item?.system?.isFoundational === true;
/** Core/excluded-slot flag (e.g. neural link backbone). */
export const isCyberwareCore = (item) => item?.system?.core === true;
/** Humanity loss for an item. CPR (v0.92) stores `humanityLoss: {static, roll}`; `static` is the
 *  listed loss (0 is real: fashionware). Older data used total/base. Else 0. */
export const getHumanityLoss = (item) =>
  item?.system?.humanityLoss?.static ?? item?.system?.humanityLoss?.total ?? item?.system?.humanityLoss?.base ?? 0;
/** Raw humanityLoss parts (undefined preserved). `static` is CPR's real field; when present (even 0)
 *  callers use it as-is. Otherwise they apply the reference engine's `total || base || fallback` chain. */
export const getHumanityLossParts = (item) => ({
  static: item?.system?.humanityLoss?.static,
  total: item?.system?.humanityLoss?.total,
  base: item?.system?.humanityLoss?.base,
});
/** Cyberware/clothing/etc. subtype (e.g. "borgware", "fashionware"). */
export const getSystemType = (item) => item?.system?.type ?? null;

// ---- concealment (weapons / armor / cyberware share the concealable mixin) ---

export const isConcealable = (item) => item?.system?.concealable?.concealable === true;
export const isConcealed = (item) => item?.system?.concealable?.isConcealed === true;

// ---- weapons ---------------------------------------------------------------

export const getWeaponType = (item) => item?.system?.weaponType ?? null;
export const getWeaponSkill = (item) => item?.system?.weaponSkill ?? null;

// ---- ammo ------------------------------------------------------------------

export const getAmmoVariety = (item) => item?.system?.variety ?? null;
export const getAmount = (item) => item?.system?.amount ?? item?.system?.quantity ?? 0;

// ---- gear / drugs ----------------------------------------------------------

/** Description text (system.description.value, or a bare string), lowercased-safe. */
export const getDescriptionText = (item) =>
  String(item?.system?.description?.value ?? item?.system?.description ?? "");
/** Drug/dose quantity: amount, then quantity, defaulting to 1 (reference `|| 1`). */
export const getDrugQuantity = (item) => item?.system?.amount || item?.system?.quantity || 1;
/** Item IDs installed inside a container/launcher (system.installedItems.list). */
export const getInstalledItemIds = (item) => item?.system?.installedItems?.list ?? [];

// ---- roles -----------------------------------------------------------------

/** Role rank: system.rank, falling back to level, then first ability rank. */
export const getRoleRank = (item) =>
  item?.system?.rank ?? item?.system?.level ?? item?.system?.abilities?.[0]?.rank ?? 0;

// ---- actor stats & skills --------------------------------------------------

const STAT_PATH = {
  cool: "cool",
  int: "int",
  emp: "emp",
  luck: "luck",
  ref: "ref",
  body: "body",
};

/** Actor stat .value (e.g. "cool", "int", "emp", "luck", "body"). */
export const getStat = (actor, stat) => {
  const key = STAT_PATH[stat] ?? stat;
  return actor?.system?.stats?.[key]?.value ?? 0;
};
export const getStatMax = (actor, stat) => {
  const key = STAT_PATH[stat] ?? stat;
  return actor?.system?.stats?.[key]?.max ?? getStat(actor, stat);
};

/** Raw stat {value, max} (undefined preserved) — for the EMP/humanity derivation,
 *  which distinguishes "sheet has no value" from "value is 0". */
export const getStatRaw = (actor, stat) => {
  const key = STAT_PATH[stat] ?? stat;
  const s = actor?.system?.stats?.[key];
  return { value: s?.value, max: s?.max };
};

export const getReputation = (actor) => actor?.system?.reputation?.value ?? 0;

/** Eurobucks on hand (system.wealth ledger value). */
export const getWealth = (actor) => actor?.system?.wealth?.value ?? 0;

/**
 * Spend (or grant, with negative `amount`) eurobucks — the ONE wealth WRITE path.
 * Prefers CPR's ledger API so the transaction lands in the character's wealth
 * ledger like any native trade; falls back to a plain update on non-CPR docs.
 */
export const spendWealth = (actor, amount, reason) => {
  if (typeof actor?.deltaLedgerProperty === "function") {
    return actor.deltaLedgerProperty("wealth", -amount, reason);
  }
  return actor.update({ "system.wealth.value": getWealth(actor) - amount });
};

/** Hit points {value, max} from derivedStats (macro wound-heat path, §12406). */
export const getHP = (actor) => {
  const max = actor?.system?.derivedStats?.hp?.max || 1;
  return { value: actor?.system?.derivedStats?.hp?.value ?? max, max };
};

/** Humanity {value, max} from derivedStats. */
export const getHumanity = (actor) => ({
  value: actor?.system?.derivedStats?.humanity?.value ?? 0,
  max: actor?.system?.derivedStats?.humanity?.max ?? 0,
});

/** Raw sheet humanity {value, max} (undefined preserved) — lets the caller detect
 *  whether the sheet carries humanity at all (sheet-driven vs. EMP-derived). */
export const getHumanitySheet = (actor) => ({
  value: actor?.system?.derivedStats?.humanity?.value,
  max: actor?.system?.derivedStats?.humanity?.max,
});

/**
 * Skill level by skill-item name (e.g. "Wardrobe & Style", "Personal Grooming",
 * "Perception"). Exact-name match by default (matches the reference engine); pass
 * insensitive=true to relax case. Returns 0 when the skill item is absent.
 */
export const getSkillLevel = (actor, skillName, insensitive = false) => {
  const items = getItems(actor);
  for (const it of items) {
    if (it.type !== ITEM_TYPE.SKILL) continue;
    const match = insensitive
      ? String(it.name).toLowerCase() === String(skillName).toLowerCase()
      : it.name === skillName;
    if (match) return it.system?.level ?? 0;
  }
  return 0;
};

/** CPR fallback path for perception when no Perception skill item exists. */
export const getConcentrationPerception = (actor) =>
  actor?.system?.skills?.concentration?.perception?.level ?? 0;

// ---- collections & effects -------------------------------------------------

/** All embedded items as an array (actor.items can be a Map-like collection). */
export const getItems = (actor) => {
  const items = actor?.items;
  if (!items) return [];
  return Array.from(items.values?.() ?? items);
};

/** Items filtered by CPR type. */
export const getItemsOfType = (actor, type) => getItems(actor).filter((i) => i.type === type);

/** Active Effects on an actor (array). */
export const getActorEffects = (actor) => {
  const fx = actor?.effects;
  if (!fx) return [];
  return Array.from(fx.values?.() ?? fx);
};

/** Active Effects on an item (array). */
export const getItemEffects = (item) => {
  const fx = item?.effects;
  if (!fx) return [];
  return Array.from(fx.values?.() ?? fx);
};

/** Effect changes ([{key, value, mode, …}]); empty array when disabled/absent. */
export const getEffectChanges = (effect) => {
  if (!effect || effect.disabled) return [];
  return effect.changes ?? [];
};

/** Effect changes INCLUDING disabled effects — the chrome-classification path keys
 *  off sc.chrome.* regardless of enabled state (matches the reference engine). */
export const getEffectChangesRaw = (effect) => effect?.changes ?? [];
