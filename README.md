# Night City: Style Over All

*Style Over Substance, mechanized — for Cyberpunk RED on Foundry VTT.*

A Foundry VTT module for the **Cyberpunk RED** system. Pick who's looking, and it tells you what they take you
for, whether your look fits where you are, how easy you are to pick out of a crowd, and whether you look like trouble —
in Cyberpunk RED's own numbers. Plus: dress for someone, and pass as someone.

> **Status:** 0.2.0 in development (the rework). Verified on Foundry v12 (Cyberpunk RED 0.92) and v13 (Cyberpunk RED 0.93).

## What it does

**The Wardrobe** (one window per character) answers the table's three questions as you dress:

| Readout | What it means at the table |
|---|---|
| **Read as** | What the chosen observer takes you for (a Tyger Claws ganger, a corpo, a nobody), and why — from what actually shows |
| **Fit** | *Fits*: +1 to Persuasion, Bribery, Trading and Conversation here (RED's complementary bonus). *Stands out*: the GM may raise the DV (or a flat penalty, by setting) |
| **Spotted** | The Perception DV to pick you out of a crowd (Cold 17 · Warm 15 · Hot 13 · Blazing 9) |
| **Threat** | Low → extreme; high and up gives +1 to Facedown |
| **Face** | Showing or hidden (masks, respirators, a raised hood) |

![The Wardrobe: who's looking, the five readouts, the body rail from head to feet, and the layers on the torso with a hidden knife](docs/screenshots/wardrobe.jpg)

- **Dressing is physical.** Clothes sit on body zones in layers; a closed coat covers what's under it, an open jacket
  lets a holster *print*, gloves hide chrome hands. Plain Cyberpunk RED clothing gets sensible slots automatically.
- **Pass as someone.** Impersonation is an Acting roll (COOL + Acting + 1d10) that sets the DV; a full set of the
  group's pieces adds +1; the observer rolls Human Perception or Perception to see through it. The Wardrobe shows
  how often it holds before you roll.

  ![Passing as NCCS: Acting 15 + 1d10 against the street's 11, holding about 78% of the time](docs/screenshots/wardrobe-pass-as.png)
- **Recognised.** Reputation (RED core p.193): strangers have heard of you on a roll under your Rep; at Rep 7 you're
  known on sight, whatever you wear.
- **Coloured garment icons** replace the generic clothing icons, coloured from the item's name, faction or style.
- **GM Dashboard:** Scene (everyone's readouts for the scene's district and venue, pins, faction tension), Door
  (dress codes and door rules), Disguise (who's passing as what).
- **Factions, districts, venues and brands** you can edit, hide or add to (homebrew), and **content packs** to share
  them or import a setting.
- **An API** (`getStyleSummary`) other modules and HUDs use to show the readouts.
- **Shops are Cyberpunk RED's own:** save a shop recipe in GM Config → Clothing → Shops (where its items come from,
  brands, garments, styles, price band, price ×, how many) and **stock a Cyberpunk RED shop** with it, or **make a roll
  table** from it for restocks, loot or another shop module.
- **Macros for the hotbar:** the *Style Over All Macros* compendium. Players get Wardrobe, Change Outfit, Pass As…,
  Zip, Raise or Flip, Scan Style and Share My Look; the GM gets the Style Dashboard, Door Check, Stock a Shop (clothing
  onto a new or an existing Cyberpunk RED shop) and the settings. Drag one onto the hotbar.
- Parked behind a setting: the classic Style Checker with The Garden social feed.

### The GM Dashboard

| Scene | Door | Disguise |
|---|---|---|
| ![Everyone in the scene with what they read as, their Spot DV and Facedown bonus](docs/screenshots/gm-dashboard-scene.jpg) | ![Totentanz's door rules and who gets let in, flagged or turned away](docs/screenshots/gm-dashboard-door.jpg) | ![Who could pass as NCCS, and how often each disguise holds](docs/screenshots/gm-dashboard-disguise.jpg) |

### Chat cards and tuning

| Chat cards | GM Config |
|---|---|
| ![The lookbook, door verdicts, a style read and a disguise roll in chat](docs/screenshots/chat-cards.png) | ![Tuning: the scoring preset and the RED-rules dials with their defaults](docs/screenshots/gm-config-tuning.png) |

## Requirements

- Foundry VTT **v12** with Cyberpunk RED 0.92, or **v13** with Cyberpunk RED 0.93. One download covers both; the differences are handled in `scripts/compat.mjs`.
- The **Cyberpunk RED** system (`cyberpunk-red-core`)

## Installation

In Foundry: **Add-on Modules → Install Module**, paste the manifest URL:

```
https://github.com/christinophrappuccino/night-city-style-over-all/releases/latest/download/module.json
```

Updates arrive through Foundry's module updater (the manifest always points at the latest release). The **Night City Catalog** compendium (an original starter wardrobe — Ofuda · Brass Lotus · Rustwerk, every piece pre-flagged with style data) and the **Style Over All Macros** compendium install with the module, in a *Night City: Style Over All* compendium folder.

### Building from source

```
npm install        # dev tooling (the Foundry CLI)
npm test           # the engine parity gate
npm run build:packs  # compile packs-src/ → packs/ (LevelDB compendia); add a pack name to build just that one
node tools/make-macro-icons.mjs  # colour the macros' icons (icons/macros/) after adding or changing a macro
npm run build:drops  # build the clothing drops add-on (its own repo, beside this one in Data/modules)
```

Clothing drops (new clothes and brands, released over time in a separate add-on module) are described in
[docs/clothing-drops.md](docs/clothing-drops.md).

Releases are cut by tagging `vX.Y.Z` — GitHub Actions runs the gate, builds the packs, pins the version, and attaches `module.json` + `module.zip`.

## Migrating legacy `sc.*` items (Migration 002)

Items authored under the old macro carry their style metadata as Active Effects with `sc.*` keys. The module reads those forever (**dual-read**), but the modern home for that data is the `styleData` flag, authored on the item sheet's **Style** tab.

**The rules (Decision D4):**

- The engine reads **both** `sc.*` Active Effects and `styleData` flags — old items keep working with no action required.
- If an item has a `styleData` flag, its `sc.*` effects are **ignored entirely** (flags win; nothing is ever double-counted).
- Conversion is **non-destructive**: the migrator writes the flag and leaves the effects in place (now inert). Deleting the flag reverts the item to its effects.
- Converting changes **storage, not results** — a converted item produces byte-identical reads (enforced by the parity gate).

**How to convert:** automatically on first load after updating (world + actor items), per item via the Style tab's *Convert* button, or in bulk with a scope of your choosing (everything / world items / actors / one folder / one actor) from **Settings → Open Config & Tuning → Migration**, with a dry-run report first. Items inside unlinked scene tokens are left alone — dual-read covers them.

### Supported `sc.*` ↔ `styleData` mapping

| Active Effect key | `styleData` field | Meaning |
|---|---|---|
| `sc.archetype.<key> = n` | `archetype: {<key>: n}` | direct archetype signal |
| `sc.style.<key> = n` | `style: {<key>: n}` | style genre signal |
| `sc.district.<key> = n` | `district: {<key>: n}` | district fit signal |
| `sc.faction.<key> = n` | `faction: {<key>: n}` | faction signature — cascades into archetype, virtual styles, chrome, cost, and disguise DC at read time |
| `sc.chrome.<key> = n` | `chrome: {<key>: n}` | chrome read category |
| `sc.vibe.<key> = n` | `vibe: {<key>: n}` | expressive vibe tag |
| `sc.cost = n` | `cost: n` | perceived-cost adjustment (eb) |
| `sc.armor = n` | `armor: n` | perceived-armor adjustment |
| `sc.heat = n` | `heat: n` | flat heat contribution |
| `sc.disguise.dc = n` | `disguiseDc: n` | disguise DC bonus |
| `sc.antiStyle.suppress = n` | `antiStyleSuppress: n` (0–1) | anti-style suppression |
| `sc.slot.<key>` / `sc.region.<key>` / `sc.side.<key>` / `sc.brand.<key>` | `scSlot` / `region` / `side` / `brand` | slot-model bridge tags |
| `sc.layer.<n>` | `layer: n` | layering depth |
| *anything else* | `_unmapped: [...]` | preserved losslessly, never dropped |

Faction cascades are **never baked in** at conversion — the flag stores the raw authored keys, and the cascade is derived at read time exactly as it was for the effects, so retuning the cascade later affects converted and unconverted items identically.

## For developers

- **Architecture & spec:** [`SC-Module-Architecture-Guide.md`](./SC-Module-Architecture-Guide.md) — the authoritative design doc (31 sections).
- **AI-assist instructions:** [`CLAUDE.md`](./CLAUDE.md) — operating rules for development with Claude Code.
- **Reference implementation:** `stylechecker2_0_Phase82.js` — the original macro this module ports.

Built as ES modules for Foundry V12 and V13 (`scripts/compat.mjs`). Pure-engine core, CPR-adapter isolation, settings-backed storage with versioned migrations.

### Roadmap (high level)

`M0`–`M9`: the macro port (engine, apps, item style tab, migrations, live layer, catalog, API). **Rework 0.2.0:** `R0` fixes and performance → `R1` RED-rules readouts → `R2` the summary API → `R3` the windows → `R4` content packs → `R5` v13 readiness, docs, release.

### Public API

The module exposes a curated, versioned API for macros and other modules:

```js
const api = game.modules.get("night-city-style-over-all").api;

// The engine pipeline — the same spine every app uses (§29.1).
const reads = api.computeActorReads(actor);                    // self view
const seen  = api.computeActorReads(actor, { view: "observed" }); // what physically shows
// Hypothetical outfits: pass { items } to preview without touching the actor.

// Quick reads & cards
await api.performQuickRead({ scanner, target }); // roll → tier → whispered card
await api.postLookbook(actor);                   // public "fit pic" card

// Configuration
api.getTunables();          // effective formula dials (defaults + GM overlay)
api.presets.list;           // scoring presets (named philosophies)
api.getEngineConfig();      // factions / districts / brands / …

// App openers (they focus a window that's already open)
api.openStyleChecker(actor, { tab: "profile", observer: "faction:tyger_claws" });
api.openWardrobe(actor, { observer: "street", slot: "jacket" });
api.openGMDashboard(); api.openConfig();

// For macros (what the Style Over All Macros compendium uses)
api.userActor();                         // the token you control, else your character
await api.chooseActor({ title });        // ask which of your characters (no question if there's one)
api.wearToggles(actor);                  // [{ item, name, mode, next }]: then api.setWear(item, next)
api.shopRecipes(); api.cprShops();       // shop recipes; Cyberpunk RED shops in the world
await api.stockShop(recipeId, { target, count }); // stock a new shop (no target) or add to an existing one
api.dialogOptions;                       // pass to a Dialog so it gets the module's look
```

Macro sources live in `packs-src/ncsoa-macros/*.js`: the macro's own script, headed by `//@ id`, `name`, `icon` and
`tint` lines (`tools/macro-pack.mjs`). Never change a released macro's id: hotbars point at it.

#### Content packs (share homebrew, import setting packs)

GM Config → Config Data → **Content packs**. A pack is one JSON file holding factions, districts, venues (door
rules), brands, shops, trends, uniforms and clothing items:

```json
{ "format": "ncsoa-content-pack", "version": 1, "id": "my-city", "name": "My city", "note": "…",
  "custom": { "factions": {}, "districts": {}, "gates": {}, "brands": {} },
  "shops": [], "trends": [], "uniforms": [], "items": [] }
```

Entries in `custom` use the same shapes as the built-in lists. A key the module already has is an *edit* (only
the fields you give change); a new key with `"homebrew": true` is a new entry. Importing tags everything with the
pack's id: re-importing a newer version replaces it, and **Remove** takes out exactly what it brought. With *Keep my
own changes* ticked, anything you made or edited yourself is left alone. Clothing items go into a world Item folder
named after the pack. **Export my homebrew** downloads your own work as a pack to share.

**Offering a pack from your own module.** Register it and it shows under *Ready to import*, with **Update** when you
ship a newer `release`:

```js
Hooks.once("styleCheckerRegisterPacks", (api) => api.registerContentPack({
  id: "my-pack", module: "my-module", file: "content/my-pack.json", name: "My pack", release: "1.0.0", note: "…",
}));
```

`api.contentPacks()` lists every offered pack with `imported`, `importedRelease` and `update`. A pack may carry
`"release": "x.y.z"`; the world remembers which release it imported.

Districts can carry `securityCode: { level, responder, intensity }` and `streetRules: [ … ]`, and factions can carry
`identifiers` (their street look). The Wardrobe's *Where you are* fold and the GM Dashboard show them.

#### The style summary (for HUDs and skins)

`api.getStyleSummary(actor, opts)` returns about 1 KB of plain data, cached until something that matters changes:

```js
const s = api.getStyleSummary(actor, {
  observer: "street",            // or "faction:<key>" | "token:<actor uuid>"
  district: undefined,           // undefined = the active scene's tag; null = none; or a district key
  gate: undefined,               // a venue (scene gate) key, same rules
  disguiseAs: "tyger_claws",     // optional: passing as a faction
});
s.readAs    // { key, label, parent, confidence, pinned, runnersUp } — what they take you for
s.fit       // { verdict: "fits"|"even"|"out", plus, minus, dvUp, skills, reason } — does it help your roll here
s.spot      // { dv, band } — Perception DV to pick you out of a crowd
s.threat    // { band: "low"…"extreme", plus, facedownBase } — +1 to Facedown when you look like trouble
s.recognised // { rep, chance, onSight } — RED core p.193
s.heat, s.drip, s.vibes, s.conceal, s.outfit, s.disguise, s.context
```

Everything is a band or a number, never a colour: paint it with your own palette (`api.metricBands(key)` gives a
metric's live thresholds). `api.computeFit` and `api.computeDisguiseRoll` give the full explainable results behind
`fit` and `disguise`; `api.sceneActors()` and `api.observerOptions(actor)` give the people on the scene and the
observer picker's choices.

**Theming:** `api.setTheme("my-theme")` sets `:root[data-ncsoa-theme="my-theme"]`. Style the module's windows with
`:root[data-ncsoa-theme="my-theme"] .ncsoa { --ncsoa-bg: …; --ncsoa-cyan: …; }`.

Custom hooks fire at the natural seams (names on `api.HOOKS`):

| Hook | When | Payload |
|---|---|---|
| `styleCheckerScanComplete` | a quick read finishes (token scan or lookbook read) | `{ scanner, target, tier, total, read }` |
| `styleCheckerGateVerdict` | a scene-gate verdict posts | `{ actor, gateName, verdict }` |
| `styleCheckerOutfitApplied` | a staged Wardrobe look commits | `{ actor, changed }` |
| `styleCheckerLookbookShared` | a lookbook card is shared | `{ actor }` |
| `styleSummaryChanged` | an actor's summary changed (debounced; only computed while something listens) | `{ actorId, actorUuid, observer, summary, changed }` |
| `styleCheckerThemeChanged` | `api.setTheme` was called | `{ theme }` |
| `styleCheckerRegisterPacks` | once at setup: the time to `api.registerContentPack(…)` | the api |

```js
Hooks.on("styleCheckerScanComplete", ({ scanner, target, tier }) => {
  console.log(`${scanner.name} read ${target.name}: ${tier}`);
});
```

Additions keep `api.apiVersion`; renames/removals bump it.

## A note on intellectual property

Night City: Style Over All is unofficial content provided under the Homebrew Content Policy of R. Talsorian Games and is not approved or endorsed by RTG. This content references materials that are the property of R. Talsorian Games and its licensees. Names from Cyberpunk 2077 belong to CD PROJEKT RED; this is non-commercial fan content under the CD PROJEKT RED Fan Content Guidelines.

It ships only original writing and tooling and does not reproduce sourcebook text, rules, art or logos. The optional **Streets of 2045** pack (GM Config → Config Data → Content packs → *Comes with the module*) describes Night City's places, gangs and fashion in our own words, for use with Cyberpunk RED; it is free, and nothing in it replaces the books. Please support the official releases.

## Links

- **Source:** [github.com/christinophrappuccino/night-city-style-over-all](https://github.com/christinophrappuccino/night-city-style-over-all)

## License

[MIT](LICENSE). You can use, change and share this module, including in your own projects, as long as the copyright
notice and licence text stay with it. It covers only this module's code and the text we wrote ourselves, including the
Streets of 2045 pack. The names of places, gangs, corporations and brands from Cyberpunk, Cyberpunk RED and Cyberpunk 2077
are used as references only and are not licensed here; they belong to R. Talsorian Games, CD PROJEKT RED and their
licensees. The bundled fonts keep their own licences (below).

### Fonts

Bundled in `fonts/`, each under the SIL Open Font License 1.1 (licence text alongside):

- **Saira Extra Condensed** — The Saira Project Authors (`OFL-SairaExtraCondensed.txt`)
- **Chakra Petch** — The Chakra Petch Project Authors (`OFL-ChakraPetch.txt`)
- **Barlow** — The Barlow Project Authors (`OFL-Barlow.txt`)
- **Share Tech Mono** — Carrois Type Design, Ralph du Carrois (`OFL.txt`)
