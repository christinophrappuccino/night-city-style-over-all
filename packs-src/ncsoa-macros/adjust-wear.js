//@ id: ncsoaMcAdjustWer
//@ name: Zip, Raise or Flip
//@ icon: hoodie
//@ tint: player
// Zip a coat, raise a hood, push up your shades: change how a piece you have on is worn.
const api = game.modules.get("night-city-style-over-all")?.api;
if (!api) return ui.notifications.warn("Turn on Night City: Style Over All to use this macro.");
const who = api.userActor() ?? await api.chooseActor({ title: "Whose clothes?" });
if (!who) return;
const flips = api.wearToggles(who);
if (!flips.length) return ui.notifications.info(`${who.name} has nothing on that zips, raises or flips.`);
const esc = (s) => Handlebars.escapeExpression(s);
const pick = flips.length === 1 ? flips[0] : await new Promise((resolve) => {
  const buttons = Object.fromEntries(flips.map((f, i) => [i, { label: `${esc(f.name)}: ${f.mode} → ${f.next}`, callback: () => resolve(f) }]));
  new Dialog({ title: `${who.name}: how it's worn`, content: "<p>Pick a piece to change.</p>", buttons, close: () => resolve(null) }, api.dialogOptions).render(true);
});
if (!pick) return;
await api.setWear(pick.item, pick.next);
ui.notifications.info(`${pick.name}: ${pick.next}.`);
