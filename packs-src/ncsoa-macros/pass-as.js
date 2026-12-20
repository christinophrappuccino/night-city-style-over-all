//@ id: ncsoaMcPassAs001
//@ name: Pass As…
//@ icon: mask
//@ tint: player
// Opens your Wardrobe on Pass As: who you could pass for, and how well your outfit holds up.
const api = game.modules.get("night-city-style-over-all")?.api;
if (!api) return ui.notifications.warn("Turn on Night City: Style Over All to use this macro.");
const who = api.userActor() ?? await api.chooseActor({ title: "Who's in disguise?" });
if (who) api.openWardrobe(who, { fold: "pass" });
