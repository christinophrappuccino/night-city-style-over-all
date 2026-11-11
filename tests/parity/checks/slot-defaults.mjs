/**
 * checks/slot-defaults.mjs — R3 / plan §12: plain CPR clothing gets a slot, region, layer and coverage.
 */

import { guessScSlot, withSlotDefaults, zoneOf } from "../../../scripts/engine/slot-defaults.mjs";
import { resolveVisibility } from "../../../scripts/engine/visibility.mjs";
import { concealment } from "../../../scripts/engine/red-reads.mjs";
import { TUNABLES_DEFAULTS } from "../../../scripts/config/tunables.mjs";

export default function slotDefaultChecks() {
  const T = TUNABLES_DEFAULTS;
  const cprItem = (id, name, type, flags = {}) => ({
    id, name, type: "clothing", effects: [], flags,
    system: { equipped: "equipped", type, style: "genericChic", price: { market: 50 } },
  });
  const checks = [];

  checks.push({
    name: "slots — guess from the name first, then CPR's clothing type; authored wins",
    actual: [
      guessScSlot({ name: "Grey Trench Coat", cprType: "jacket" }),
      guessScSlot({ name: "Black Hoodie", cprType: "top" }),
      guessScSlot({ name: "Kevlar Helmet", cprType: "hats" }),
      guessScSlot({ name: "Earrings", cprType: "jewelry" }),
      guessScSlot({ name: "Nomad Leathers Top", cprType: "top" }),
      guessScSlot({ name: "Anti-smog mask", cprType: "hats" }),
      guessScSlot({ name: "Thing", cprType: "bottoms", authored: "kilt" }),
      guessScSlot({ name: "Thing", cprType: null }),
    ],
    expected: ["coat", "overshirt", "hat", "necklace", "shirt", "respirator", "kilt", null],
  });

  const filled = withSlotDefaults({ layer: 5 }, { name: "Leather Jacket", cprType: "jacket" }, T.slots);
  checks.push({
    name: "slots — defaults fill only what's missing (authored layer kept)",
    actual: { scSlot: filled.scSlot, regions: filled.regions, layer: filled.layer, coverage: filled.coverage, defaulted: filled._defaulted },
    expected: { scSlot: "jacket", regions: ["torso", "arms"], layer: 5, coverage: "major", defaulted: ["scSlot", "regions", "coverage"] },
  });

  checks.push({
    name: "slots — body zones (a coat sorts under Torso, gloves under Arms & hands)",
    actual: [zoneOf(["torso", "arms", "legs"]), zoneOf(["hands"]), zoneOf(["eyes"]), zoneOf([])],
    expected: ["torso", "arms", "face", "other"],
  });

  // A plain CPR tee under a plain CPR jacket: the jacket now covers it, and covers a holster when closed.
  const tee = cprItem("tee", "Tee", "top");
  const jacketOpen = cprItem("jk", "Bomber", "jacket");
  const jacketClosed = cprItem("jk", "Bomber", "jacket", { "night-city-style-over-all": { styleData: { wearMode: "closed" } } });
  const vOpen = resolveVisibility({ items: [tee, jacketOpen] }, T.slots);
  const vClosed = resolveVisibility({ items: [tee, jacketClosed] }, T.slots);
  const gun = [{ id: "g", name: "Pistol" }];
  checks.push({
    name: "slots — a plain CPR jacket covers the tee (more when closed) and decides concealment",
    actual: {
      teeOpen: vOpen.value.tee, teeClosed: vClosed.value.tee,
      jacketMode: vOpen.items.find((i) => i.id === "jk").wearMode,
      concealOpen: concealment({ concealed: gun, worn: vOpen.items }, T).status,
      concealClosed: concealment({ concealed: gun, worn: vClosed.items }, T).status,
    },
    expected: {
      teeOpen: T.slots.transmission.partial, teeClosed: T.slots.transmission.major,
      jacketMode: "open", concealOpen: "prints", concealClosed: "hidden",
    },
  });
  return checks;
}
