//@ id: ncsoaMcScanStyle
//@ name: Scan Style
//@ icon: mirrorshades
//@ tint: player
// Size up the person you're targeting (hover a token and press T). The read comes to you in a whisper.
const api = game.modules.get("night-city-style-over-all")?.api;
if (!api) return ui.notifications.warn("Turn on Night City: Style Over All to use this macro.");
const target = [...game.user.targets][0]?.actor;
if (!target) return ui.notifications.info("Target someone first: hover their token and press T.");
const scanner = api.userActor() ?? await api.chooseActor({ title: "Who's looking?" });
if (scanner) await api.performQuickRead({ scanner, target });
