# Clothing drops

New clothes and brands, released over time, so GMs don't have to make their own. Drops ship in a separate add-on
module, **Night City: Style Over All - Clothing Drops**, with its own repository
(`christinophrappuccino/night-city-style-over-all-drops`), checked out beside this module in `Data/modules`. It needs
this module. The builder stays here, because it draws with this module's engine and garment icons.

## What players and GMs get

- A **Clothing Drop Tables** compendium with one roll table per drop, each result pointing at the real item: for
  restocks, loot, or any shop module that rolls on tables.
- A **Clothing Drops** compendium with one folder per drop. Every piece is a normal Cyberpunk RED clothing item with
  its Style Over All data already filled in and an icon drawn in its own colours. Drag a piece onto a sheet, or
  stock a shop with it: in GM Config → Clothing → Shops, a shop recipe whose *Items from* includes Clothing Drops
  (optionally limited to the drop's brand) stocks a Cyberpunk RED shop in one click. On Foundry v13, Cyberpunk RED's own item browser and shopping cart find it too.
- The drop's **brands**, offered in GM Config → Config Data → Content packs under *Ready to import*. A GM is told
  once when a new drop or a newer release is waiting. Importing adds the brands to the world, so the clothes read
  with their brand; **Update** appears when a newer release ships.

## Making a drop

1. Write `drops-src/<id>.json` in the add-on's folder. Claude can write it from a short brief, e.g. "a street-tier label in Heywood, eight
   pieces, goth church-surplus, mostly under 100eb". The format is described at the top of
   `tools/drops/drop-lib.mjs`; the add-on's `drops-src/hollow-saint-01.json` is a full example (a copy is the gate's
   fixture in `tests/fixtures/drops/`).
   - Per item, only `key`, `name`, `slot`, `style` and `price` are required. Give `icon` (one of the garment icons,
     `engine/garment-icon-list.mjs`) and `colors` so the piece looks the way you mean.
   - **Never rename an item's `key`** once a drop is released: the compendium id comes from it, so a renamed key is
     a new item and the old one disappears from the compendium.
   - Original text only. The builder refuses anything that looks like a book page reference.
2. `npm run build:drops` (run here) checks every drop and builds the add-on folder beside this one (compendium,
   icons, content packs, the list the add-on registers). `npm run build:drops -- --check` only checks;
   `--out <folder>` and `--src <folder>` point it elsewhere.
3. Test it: v12 finds the add-on in `Data/modules` directly, and the v13 test install has a link to it
   (`C:\Foundry\v13-data\Data\modules\night-city-style-over-all-drops`). Close Foundry before building: the
   compendium can't be replaced while it's open.
4. Bump `release` in the drop file when you change a released drop.

## Releasing

Tag the add-on's repository `vX.Y.Z`. Its workflow checks out this module (branch from the repository variable
`NCSOA_REF`, default `main`), builds the drops with `tools/build-drop.mjs --out . --src drops-src`, pins the version
and attaches `module.json` and `module.zip`. Its manifest URL is
`https://github.com/christinophrappuccino/night-city-style-over-all-drops/releases/latest/download/module.json`.

## For other modules

Any module can offer content packs the same way:

```js
Hooks.once("styleCheckerRegisterPacks", (api) => api.registerContentPack({
  id: "my-pack", module: "my-module", file: "content/my-pack.json", name: "My pack", release: "1.0.0", note: "…",
}));
```
