//@ id: ncsoaMcShareLook
//@ name: Share My Look
//@ icon: necklace
//@ tint: player
// Posts your outfit to chat as a Lookbook card everyone can see (and size up).
const api = game.modules.get("night-city-style-over-all")?.api;
if (!api) return ui.notifications.warn("Turn on Night City: Style Over All to use this macro.");
const who = api.userActor() ?? await api.chooseActor({ title: "Whose look?" });
if (who) await api.postLookbook(who);
