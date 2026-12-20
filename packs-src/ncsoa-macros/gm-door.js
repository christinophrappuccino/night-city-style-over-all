//@ id: ncsoaMcDoorCheck
//@ name: GM: Door Check
//@ icon: hat-tophat
//@ tint: gm
// GM only. Opens the dashboard at the door: who the bouncer lets in, and who gets turned away.
const api = game.modules.get("night-city-style-over-all")?.api;
if (!api) return ui.notifications.warn("Turn on Night City: Style Over All to use this macro.");
if (!game.user.isGM) return ui.notifications.warn("That one's for the GM.");
api.openGMDashboard("gate");
