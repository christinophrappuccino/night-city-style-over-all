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
     `engine/garment-icon-list.mjs`) and `colors` so the piece looks the way you mean. A `print` (one of
     `GARMENT_PRINTS`: skull, cat, cassette, mushroomCloud…) puts a motif on the front in the trim colour; with
     `"pattern": "graphic"` the print is the graphic.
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

## Writing the descriptions

Every drop uses the same voice (the GM, 2026-12-13: "as we build more packs of clothes… use a similar style").
Night City Basics, Hollow Saint and the Rockerboy tees are the reference: read a dozen of them before writing.

- **Short.** One to three sentences, about 15 to 40 words. The item card is small, and the GM reads it out loud.
- **The thing first, then one or two telling details:** what it costs, where it's sold, who wears it, what it gets
  used for on the street, what goes wrong with it. "Six pockets. The cops know about four." beats any adjective.
- **Each one stands on its own.** The reader hasn't read the sourcebook or the item next to it. Say who a name
  is ("the media giant DMS", "The Forlorn Hope, a Night City bar") and spell out the fact a joke turns on, or the
  joke is lost. "Their label let an idol singer put out their best song first. You think it's hers." works;
  "the worst contract ever signed" alone doesn't.
- **Dry, specific humour,** from how people really use and abuse their clothes. Not every line ends on a
  punchline; let some just stop.
- **Plain spoken words.** Contractions, short sentences, British spelling (colour, tyre) as in the rest of the module.
- **Vary the openings.** Don't start every one with "A [adjective] [noun] with…". Start with the price, the label,
  the wearer, the band, a fact.
- **Night City, lightly.** A setting word where it's natural (eddies, chrome, ripperdoc, deck, netrunner, NCPD,
  Trauma Team, combat zone), never stacked, never invented, and never explaining the setting to someone who lives in it.
- **House labels show their habits** in their pieces: Bin Nine sells by the kilo and stitches a nine on everything;
  Kettle makes more on the whitening pen than the shoes; Halfshift tests on sixteen-hour shifts.
- **Tells to cut:** em dashes; "Let's just say"; "a testament to"; "neon-soaked"; "the air is thick with";
  three adjectives in a row; an "X, Y and Z" list in every line; the mirrored zinger ("The plating is thin; the
  swagger isn't."); ending on a moral; naming feelings; generic rain, neon and chrome.
- **Canon content** (the Rockerboy tees): names and facts only, in our own words. Never copy or closely paraphrase
  a sourcebook sentence, and such a drop is free-only.

Weak: *"A sleek, stylish jacket that embodies the gritty spirit of the streets; it's a testament to survival."*
Better: *"Halfshift's best seller: canvas, a reflective band across the shoulders and eleven pockets. Made for the
shift after the shift, and the one after that."*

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
