//@ id: ncsoaMcWardrobe1
//@ name: Wardrobe
//@ icon: coat
//@ tint: player
// Opens your Wardrobe: everything you own to wear, what you have on, and how it reads.
// Uses the token you have selected, or your character (asks which if you have several).
const api = game.modules.get("night-city-style-over-all")?.api;
if (!api) return ui.notifications.warn("Turn on Night City: Style Over All to use this macro.");
const who = api.userActor() ?? await api.chooseActor({ title: "Whose wardrobe?" });
if (who) api.openWardrobe(who);
