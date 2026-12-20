//@ id: ncsoaMcDashboard
//@ name: GM: Style Dashboard
//@ icon: badge
//@ tint: gm
// GM only. Opens the dashboard: everyone on the scene, how they read, heat and disguises.
const api = game.modules.get("night-city-style-over-all")?.api;
if (!api) return ui.notifications.warn("Turn on Night City: Style Over All to use this macro.");
if (!game.user.isGM) return ui.notifications.warn("That one's for the GM.");
api.openGMDashboard();
