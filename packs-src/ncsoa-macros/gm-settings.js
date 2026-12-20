//@ id: ncsoaMcSettings1
//@ name: GM: Style Over All Settings
//@ icon: tie
//@ tint: gm
// GM only. Opens the module's settings: brands, factions, shops, content packs and tuning.
const api = game.modules.get("night-city-style-over-all")?.api;
if (!api) return ui.notifications.warn("Turn on Night City: Style Over All to use this macro.");
if (!game.user.isGM) return ui.notifications.warn("That one's for the GM.");
api.openConfig();
