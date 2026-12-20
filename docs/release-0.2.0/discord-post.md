# Night City: Style Over All 0.2.1
The spiritual successor to my **Style Checker** macro, rebuilt as a full module. Clothes you already tagged for the macro still work as they are.
A Foundry VTT module for **Cyberpunk RED**, on Foundry v12 and v13. Pick who's looking, and it tells you what they take you for, whether your look fits where you are, how easy you are to spot, and whether you look like trouble, in RED's own numbers.

**What's in it**
- **The Wardrobe**: dress zone by zone, layer by layer. Close your coat and the holster under it stops printing. Five readouts: *Read as*, *Fit* (+1 to social rolls when you fit in), *Spotted* (the Perception DV), *Threat* (+1 Facedown) and *Face*.
- **Pass as someone**: an Acting roll sets the DV, and you see how often the disguise holds before you roll.
- **GM Dashboard**: everyone on the scene at a glance, door checks for clubs with a dress code, and who's passing as what.
- **Your own factions, districts, venues and brands**, plus content packs to share them.
- **Shops**: save a recipe and stock a real Cyberpunk RED shop with it, or make a roll table.
- **48 prints** for graphic tees and hoodies, picked on any garment's Style tab.

**For module makers and macro writers**
A versioned public API at `game.modules.get("night-city-style-over-all").api`, documented in the README:
- `computeActorReads(actor)`: everything the module reads off a character, with the reasons. Pass `{ items }` to try an outfit on without touching the sheet.
- `getStyleSummary(actor, { observer })`: a small, cached summary for a HUD, a sheet or a skin to show.
- Open any window, change how something's worn (`setWear`), post a Lookbook or run a style scan.
- `registerContentPack`: ship your own factions, brands and clothes as an add-on, the way Clothing Drops does.
- `setTheme` to restyle the windows, and `setCareWindow` for downtime modules.
- Hooks: `styleCheckerScanComplete`, `styleCheckerGateVerdict`, `styleCheckerOutfitApplied`, `styleCheckerLookbookShared`.

**Clothing Drops** (a second module, also free)
- **Night City Basics**: 135 everyday pieces, three house labels, seven shop recipes.
- **The Rockerboy Index**: a band tee for all 148 acts in R. Talsorian's free Rockerboy Index.
- **Hollow Saint**: five pieces of church-surplus streetwear.
Every piece is a normal CPR clothing item with its style set and its own coloured icon. Roll tables included.

**Install**: Add-on Modules → Install Module → paste a Manifest URL.
Style Over All:
```
https://github.com/christinophrappuccino/night-city-style-over-all/releases/latest/download/module.json
```
Clothing Drops (install Style Over All first):
```
https://github.com/christinophrappuccino/night-city-style-over-all-drops/releases/latest/download/module.json
```
The quick-start PDF is attached. Bugs, questions and outfit screenshots welcome here.
-# Unofficial fan content under R. Talsorian Games' Homebrew Content Policy; not endorsed by RTG.
