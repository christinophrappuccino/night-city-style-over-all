//@ id: ncsoaMcOutfits01
//@ name: Change Outfit
//@ icon: jacket-blazer
//@ tint: player
// Opens your Wardrobe on your saved outfits, to change into one.
const api = game.modules.get("night-city-style-over-all")?.api;
if (!api) return ui.notifications.warn("Turn on Night City: Style Over All to use this macro.");
const who = api.userActor() ?? await api.chooseActor({ title: "Who's changing?" });
if (who) api.openWardrobe(who, { fold: "outfits" });
