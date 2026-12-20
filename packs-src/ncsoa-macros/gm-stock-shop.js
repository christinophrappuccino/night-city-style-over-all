//@ id: ncsoaMcStockShop
//@ name: GM: Stock a Shop
//@ icon: bag-tote
//@ tint: gm
// GM only. Puts clothing on a Cyberpunk RED shop's shelves from one of your shop recipes
// (Style Over All settings → Clothing → Shops). Pick a shop you already have, or make a new one.
// New stock is added to what's already there. Select a shop's token first to have it picked for you.
const api = game.modules.get("night-city-style-over-all")?.api;
if (!api) return ui.notifications.warn("Turn on Night City: Style Over All to use this macro.");
if (!game.user.isGM) return ui.notifications.warn("That one's for the GM.");
const recipes = api.shopRecipes();
if (!recipes.length) return ui.notifications.warn("No shop recipes yet. Make one in Style Over All settings → Clothing → Shops.");
const shops = api.cprShops().sort((a, b) => a.name.localeCompare(b.name));
const selected = canvas.tokens?.controlled.map((t) => t.actor).find((a) => shops.includes(a));
const esc = (s) => Handlebars.escapeExpression(s);
const opt = (v, label, on) => `<option value="${v}"${on ? " selected" : ""}>${esc(label)}</option>`;
const content = `<form class="ncsoa-form">
  <div class="form-group"><label>Recipe</label><select name="recipe">${recipes.map((r) => opt(r.id, r.name)).join("")}</select></div>
  <div class="form-group"><label>Into</label><select name="target">${opt("", "A new shop, named after the recipe", !selected)}${shops.map((s) => opt(s.id, s.name, s === selected)).join("")}</select></div>
  <div class="form-group"><label>How many</label><input type="number" name="count" min="1" placeholder="the recipe's own number"></div>
</form>`;
const picked = await Dialog.prompt({
  title: "Stock a shop", content, label: "Stock it", rejectClose: false, options: api.dialogOptions,
  callback: (html) => {
    const f = (html[0] ?? html).querySelector("form");
    return { recipe: f.recipe.value, target: f.target.value || null, count: f.count.value ? Number(f.count.value) : undefined };
  },
});
if (!picked) return;
const res = await api.stockShop(picked.recipe, { target: picked.target ? game.actors.get(picked.target) : null, count: picked.count });
if (!res?.added) return ui.notifications.warn("Nothing matches that recipe. Check where its items come from and its filters.");
ui.notifications.info(`${res.actor.name}: ${res.added} item${res.added === 1 ? "" : "s"} added to the shelves.`);
res.actor.sheet?.render(true);
