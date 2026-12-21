# Changelog — Night City: Style Over All

## 0.2.3 — 2026-12-20

- Item Style tab on Foundry 13: the body zone, layer and wear buttons saved your pick but never showed it, so every
  button looked unpicked. Fixed.
- Tailor and the Style tab: "armor +1" now reads "looks more armoured, no SP". It changes how armoured the outfit
  looks to people, not its SP.
- Wardrobe: a character with no clothing gets a note on where clothes come from, and the Neck, Legs and Feet
  zones now say what goes there, like the others.

## 0.2.2 — 2026-12-20

- Character sheets on Foundry 13: the Wardrobe button did nothing when another module redrew the sheet's header buttons. Fixed.

## 0.2.1 — 2026-12-19

- GM Dashboard: it failed to open when someone's dress was wrong for a faction that has no uniform. Fixed.

## 0.2.0 — 2026-12-19 (the rework, R0–R5)

### Macros for the hotbar (GM 2026-12-13: "build a macro so players can easily open up their clothing inventory")
- A new **Style Over All Macros** compendium, in a *Night City: Style Over All* compendium folder with the catalog.
  Drag a macro onto the hotbar. Each uses the token you have selected, or your character (and asks which if you own
  several).
  - For players: **Wardrobe**, **Change Outfit** (your saved outfits), **Pass As…**, **Zip, Raise or Flip** (zip a
    coat, raise a hood: anything you have on that can change how it's worn), **Scan Style** (size up the person you're
    targeting) and **Share My Look** (the Lookbook card).
  - For the GM: **Style Dashboard**, **Door Check**, **Stock a Shop** and **Style Over All Settings**. **Stock a Shop**
    puts clothing from one of your shop recipes onto a Cyberpunk RED shop you already have (or a new one), added to
    what's on its shelves; select the shop's token first to have it picked for you.
- Cyan icons for player macros, orange for the GM's.
- API additions for macros: `userActor`, `chooseActor`, `wearToggles`, `shopRecipes`, `cprShops`, `stockShop`,
  `dialogOptions`.

### Contrast pass: readable in both looks, in light and dark (GM 2026-12-13)
- Contrast pass for both looks in Foundry's light and dark themes: text reaches WCAG AA (4.5:1, 3:1 for large numbers), control borders and focus rings 3:1.
- Cyberpunk RED look on Foundry 13: dark mode now applies. CPR 0.93 marks it `dark`, not `darkmode`, so red, green and amber text used to sit on charcoal at about 2:1.
- Cyberpunk RED look, dark mode: fills, edges and underlines use CPR's own red; red text uses a lighter red (#ff7777) that stays readable.
- Night City look: secondary text, red text and the borders of buttons, inputs and search boxes are brighter.
- Keyboard focus shows a 2px ring on every button, tab, input and picker option.
- Placeholders use the muted text colour instead of the browser's grey.
- Full read: grade and heat numbers use per-look colours, and the danger number follows its tier, so they read on both looks.
- Faction avatars show the faction colour as the tile's edge and tint; the initials stay in the text colour.
- Chat cards in the CPR light look: the note on the black header bar is readable (it rendered black on black).
- GM Config: the active scoring preset's "Active" button stays at full contrast.
- Chat cards under a skin module that draws chat cards dark, in the Cyberpunk RED light look: they now take the dark colours (the text had been near-black on dark).
- Dialogs under a skin module that paints dialog bold text white: bold numbers in the Help dialog keep the dialog's text colour.
- Cyberpunk RED look on Foundry 12: the lookbook card's "What do I make of them?" button has white text again (CPR's chat button rule had made it black).

### Switching garment icons off puts the original images back (GM 2026-12-19)

- Turning off **Coloured garment icons** or **Garment icons on the items themselves** now puts back the original image on every item that got a garment icon (the primary GM's Foundry does it, as with the baking). Before, items kept their garment icon until the GM pressed the put-back button in GM Config.
- Changing the icon look no longer redraws items' icons while **Coloured garment icons** is off.

### Fixes from the v12 test pass (2026-12-19)

- Pickers in dialogs were unreadable under a skin module that darkens dialog inputs, in the Cyberpunk RED look: and the picker took its fill from the input colour but its text from the page text colour. The text now takes the input text colour too.
- Foundry v12 gives buttons a 1px margin, so a full-width picker pushed dialogs 1px wide and showed a sideways scrollbar. Pickers have no margin now.

### Fixes from the v13 test pass (2026-12-13)
- **Dropdowns on Cyberpunk RED 0.93's item sheets open again.** On the Style tab they opened and shut straight away
  (focusing the search box scrolled the sheet, and a scroll closes the menu), and once that was fixed the menu still
  opened off the sheet's corner, cut off (CPR 0.93 blurs its sheet backgrounds, which traps fixed positioning). The
  menu now opens on the page itself where a window would trap it, and closes if its window closes.
- **Module dialogs with dropdowns no longer cut off their last row** (they sized themselves before the dropdowns
  became the module's taller searchable ones; GM Config's *Stock a Cyberpunk RED shop* dialog showed it). A dropdown's
  button also follows its list when something else changes it.
- **"How it reads" names the garment's own style** instead of "No read yet" when no extra style is set (every plain
  Cyberpunk RED clothing item and every drop piece).

### Prints: graphic tees that look like themselves (GM 2026-12-13: "should we add more graphic icons so we can do more graphic tees?")
- **48 prints** a piece can wear on its front: skulls, hearts, bolts, flames, a raised fist, anarchy and peace signs,
  cassettes, records, guitars, microphones, sound waves, cats, ghosts, fangs, a dragon, roses, a lotus, moons, suns,
  a skyline, a TV, a paper lantern, warning and radiation signs and more. Style tab → **Print** (with pictures, by
  group), the library editor and the clothing CSV (`print` column). Drawn in the trim colour, swapped for white or
  black when the trim would vanish on the main colour, and sized to the garment (a crop top gets a smaller one).
- A print only comes from the Style tab, never from a name ("Brass Lotus" grows no lotus), so every existing item
  looks exactly as before. With the pattern *graphic*, the print replaces the plain glyph.
- Data: `styleData.print` (a key of `GARMENT_PRINTS`, or absent). Drops take `print` per item.

### Shops are Cyberpunk RED's own (GM 2026-12-13: "We're not making our own shops… take out this module's shop window")
- **The shop window is gone** (its token-controls button, the Shops setting, `api.openShops`, the brand house pages in it).
  Brands stay editable in GM Config → Clothing → Brands.
- **A saved shop is now a recipe** (GM Config → Clothing → Shops): where its items come from (this world's items and/or
  any Item compendium, a drop's included), brands, garments, styles, item types, price band, price × and how many
  (empty = everything that matches, a number = that many at random). Each has two buttons:
  - **Stock a Cyberpunk RED shop** — a new container set up through Cyberpunk RED's own Shop type, or one the world
    has; copies of the matching items go on its shelves at the recipe's price (× any active trend). Players buy and
    sell there by Cyberpunk RED's rules.
  - **Make a roll table** — a world roll table whose results point at the real items (works with any shop module).
- **Every clothing drop also gets a roll table** in the add-on's new *Clothing Drop Tables* compendium.

### Clothing drops (GM 2026-12-13: "periodically add clothing expansion packs… so they don't have to make their own")
- **A drop is one source file,** `drops-src/<id>.json`: its brand(s) and its clothes (name, slot, style, price, brand,
  garment icon, colours, tones, register, fit, pattern, material, description), kept in the add-on's own repository
  (*Night City: Style Over All - Clothing Drops*, `night-city-style-over-all-drops`, beside this module in
  `Data/modules`). `npm run build:drops` here checks it and builds the add-on: one **Clothing Drops**
  compendium with a folder per drop, each piece's icon drawn in its own colours with the brand badge, and a content
  pack holding the drop's brands. Item ids come from the drop id and each item's key, so a new release updates items
  instead of duplicating them. How-to: `docs/clothing-drops.md`.
- **Packs other modules offer:** `api.registerContentPack({ id, module, file, name, release, note })`, the
  `styleCheckerRegisterPacks` hook (fired at setup) and `api.contentPacks()`. GM Config → Config Data → Content packs
  lists them under *Ready to import* with where they come from, their release and an **Update** button when a newer
  release is out; a GM is told once per release when one is waiting. Streets of 2045 registers the same way. A pack
  can carry `release`; the world keeps the release it imported.
- The import dialog says "1 brand" and mentions clothing folders only when the pack has clothing.
- The first drop: **Hollow Saint: First Mass** (5 pieces, the Hollow Saint brand), to test the pipeline.
- Checked in the v13 test world (Cyberpunk RED 0.93): the compendium shows the folder and 5 items with their icons,
  GM Config offers the drop, importing it adds the brand to the engine, no console errors. Gate 414/414 (new:
  checks/drops.mjs, checks/pack-registry.mjs).

### Verified on Foundry v13 (2026-12-10)
- Cyberpunk RED 0.93.0 runs on Foundry 13 only, and the 0.92 line on Foundry 12 only. One download of this module covers both:
  `module.json` is now minimum 12, verified 13.
- Checked by the GM in a separate v13 test world with Cyberpunk RED 0.93.0: the item Style tab on the new ApplicationV2 sheets,
  the Wardrobe and the other windows work. The windows are still ApplicationV1, which v13 supports and Foundry removes
  in v16; the swap is planned in `docs/appv2-migration.md`.

Everything below marked *Unreleased* ships as 0.2.0. Checked in the GM's own Foundry v12 world (R0–R4 tested by the
GM; both design passes checked live). The GM's private pack imports cleanly (checked 2026-11-11). Licensed MIT (`LICENSE`, shipped in the release zip). **Still owed before tagging:** a player-to-GM Tailor request tried with a real
player login.

### Care in downtime, Over / Under, drag to wear, our own zone icons (GM 2026-11-25: "Maybe we can only wash/tailor/etc in downtime?", then "put those concepts in the style over all module somehow too")
- **Care for clothes only in downtime** (world setting, off by default).
  - With it on, players can wash, take a piece to the tailor, or wear one piece over another only while the **care window** is open.
  - `api.setCareWindow(open)` opens or closes it (GM only). A skin or downtime module can open it when downtime starts and close it when downtime ends.
  - `api.careOpen()` and `api.careClosedReason()` let a skin show the lock. `api.wash(item, { force })` now refuses while care is closed unless forced. The GM can always care for clothes.
  - In the Wardrobe, while care is closed: Wash becomes "wash in downtime", Tailor is dimmed, and Over / Under shows "in downtime". Open Wardrobes re-render when the window opens or closes.
  - Checked live: as Player3 with the window closed, and again after the GM opened it.
- **Over / Under:** between two neighbouring worn layers (not a base layer), a button wears the lower one over the upper.
  - `api.swapLayers(a, b, { force })` reads the layer each piece is worn on now (its own, or its slot default) and writes both into `styleData.layer`.
  - It is care, so it follows the care window.
  - Checked live: Brandino's tank over his vest flips the vest to "partly"; swapping back restores it.
- **Drag to wear:** a closet piece dragged onto the worn pane is staged, as a click is; a worn piece dragged onto the closet is taken off (try-on, until Apply). Pieces land on their own layer: the order comes from the garment, not where it is dropped. Not yet tried by hand in Foundry.
- **Body-zone icons:** the zone rail uses one drawn figure with its zone lit (`apps/components/zone-figure.mjs`), in place of assorted Font Awesome icons.
- New file: `services/care.mjs`. Parity 410/410.

### Every garment icon, pickable (GM 2026-11-12: "we made a ton more… put them in the garment selection")
- **Icon** on the item Style tab, under Garment: all 202 garment icons (icons/garments, the worn-state versions aside),
  grouped by family (Jacket, Coat, Top, Armor…) and searchable, each with its picture; **Auto** (the default) shows the
  icon the garment and name pick now. A pick is kept as `styleData.iconKind` and wins over the automatic one; the icon
  re-bakes on change. The searchable picker now takes `data-img` (a picture per option and on its button).
  `engine/garment-icon-list.mjs` lists the icons (regenerate when icons are added). Parity 410/410.

### Everything the GM can see, edit, import and export (GM 2026-11-12: "a Clothing tab… and anything else that isn't present for the GM")
- **Clothing tab** (replaces Migration): every clothing item in the world, in the sidebar and on characters, with
  search, filters (worn, carried, sidebar, branded, nothing set yet; who has it, garment, brand) and sort. Each row
  shows its garment, brand, condition, register and leading tones (guesses marked). **Quick edit** one, or tick
  several and **edit the picked ones** together (only what you change is applied). **Who wears what** lists every
  dressed character. Sub-tabs: **Brands** (every brand, how many pieces carry it, make your own, change or hide a
  built-in), **Shops**, **Trends**.
- **Places tab**: **Venues** (433 in the GM's world: dress code, crowd tastes, weapons and chrome, who gets in) and
  **Districts** (kind, usual register, tastes, styles, colours, who runs it).
- **Factions tab** gains **Types**: every type's whole definition (name, family, description, style mix, styles it
  avoids, chrome, outfit spend, armour) and how it dresses (register, tones, telling garments); make your own types,
  hide or undo built-in ones, set a whole family's defaults. Types now live in custom content like factions, so packs
  carry them and module updates never overwrite them. Also **Uniforms**.
- **Tuning** gains **Tone guesses** (what each style, material, pattern, garment and condition leans toward, and a
  style's register) and **Kinds of district**, plus download/load of all the tone tables as one file.
- **Config Data**: every settings blob (ratings, cyberware, comments, crews, style templates, garden…) can be edited as
  JSON in place.
- One editor for all of them (apps/components/record-editor.mjs): folded sections, searchable pickers, a box per
  tone or style, and "Other fields" as JSON for anything the form doesn't cover. Every list has CSV export and
  import (new spreadsheets: clothing items, types); pack entries without a built-in say "Remove", not "Undo".
- Migration is no longer in the window; `api.migration.migrateScItems` still runs it. GM Config opens wider (760).

### Style summary v2 for skins (2026-11-13)
- `api.getStyleSummary` now also returns: `whose` (the faction read: read / off-type / hint / none, with its signs),
  `readAs.reasons` and `readAs.parts`, `tones` (leading, descriptor, top), `register` (level, label, guessed),
  `door` (verdict word and every check when a venue is set), `pieces` (worn clothing: icon, layer, what shows, wear
  state and the next one, condition, brand, set register and tones), and on `disguise` the look word and modifier,
  need / remove, register penalty, and how often it holds. `v` is 2; v1 fields are unchanged.
- New API: `setWear(item, mode?)`, `wash(item)`, `passOptions()`, `places()`.

### Streets of 2045: a public Night City pack that ships with the module (GM 2026-11-13: bundled)
- `content/streets-of-2045.json`: 104 factions, 27 districts, 411 venues, 12 brands, 15 shops, 6 trends, 8 uniforms and
  15 clothing items, with the private pack's mechanics and every description, note, street rule and item text
  rewritten in our own words for R. Talsorian's Homebrew Content Policy (no page refs, no book prices, no book title in
  its name). Off until a GM imports it: GM Config → Config Data → Content packs → *Comes with the module*.
- README: the RTG and CD PROJEKT RED fan-content disclaimers.
- Config Data: the imported packs list moved from under Spreadsheets to Content packs.
- Parity check: the bundled pack validates, keeps its counts, carries the disclaimer, has no page refs (410/410).
- The release zip must include `content/`.
- GM's calls (2026-11-13): no security codes in the public version (venue tags and district codes dropped); the 12
  venue secrets kept as rumour are gone, and two street rules that gave them away were rewritten; book NPC names stay in
  the motifs but the crude Kill Krashers slogan is out; the module keeps its name. LICENSE and README now say MIT
  covers only the code and our own text, with setting names used as references.

### Fix: changing one thing on an item no longer wipes its other style data (2026-11-13)
- The Wardrobe's wear toggle (zip a coat, raise a hood), Wash, the Garment check's fix and the icon recolour wrote
  only the field they changed through the whole-blob write, so everything else on the item (brand, colours, tones…)
  was removed. They now use `patchStyleData` (data/flags.mjs), which changes just those fields. Found before the
  Garment check fix was used; in the GM's world only one jacket looked affected, and it had nothing else set.

### Small fixes (GM 2026-11-12)
- **Item sheets stay put**: changing a colour, material or anything else on an item's Style tab no longer jumps back
  to the Description tab and the top; the tab, open sections and scroll position survive the save.
- **Tuning → Words on the cards**: the Style mix word boxes stay inside their rows.
- **Pass as**: the "Your look as…" line has room to breathe.

### The rebel tone, and "cool" only where it means something (GM 2026-11-12)
- **New tone, rebel** (twelve spokes): punk, Rockerboys, anti-corp: defiant rather than dangerous (menacing) or poor
  (scrappy). Guessed from words like punk, studs, safety pins, slogans, patches, tartan, chains, anti-corp; tartan
  and graphic prints, piercings, and half of "distressed".
- **Cool is guessed far less**: no longer from Urban Flash, Nomad Leathers, leather, mesh, carbon fibre, smart
  fabric, circuit prints or piercings; aviators, mirrorshades, biker and bomber jackets still read cool. In the GM's
  world, guessed cool went from most pieces to the two pairs of aviators.
- **Who reacts to rebel**: Rockerboys, activists, pirate and gonzo media, hackers, posers and edgerunners wear it
  (weak faction sign); the Afterlife, dive bars, underground raves and galleries like it; corp lobbies, galas, the
  executive restaurant, upscale hotels, malls, precincts, checkpoints and the Tyger Claw dojo notice it; danger
  districts like it, corp and military districts don't.
- Built-in brands: Arasaka now reads sharp, elegant and menacing (was cool); Militech adds sharp. NC2045 pack (and the
  world's imported copy, pack tag kept): SkidRow Limited adds rebel, Corporate Cool adds sharp, Arasaka sharp.

### Tone and dress register, guessed and used (GM 2026-11-12: "Build all of it")
- **Tones are guessed** for pieces without their own vibe: from the CPR style (Gang Colors → menacing, High Fashion →
  elegant, Bag Lady Chic → scrappy…), material and pattern (latex → sexy, sequins → flashy, distressed → scrappy,
  camo → rugged…), the garment (lingerie → sexy, pauldron → menacing), words in the name ("tactical", "spiked",
  "kawaii"…), condition (bloodied → menacing) and chrome on show (menacing; full borg → eerie). Small points, capped
  per piece and per outfit; covered pieces don't read. Authored and brand tones work as before, on top.
- **Two new tones**: sharp (professional, corporate) and eerie (netrunners, heavy chrome, the uncanny). Eleven spokes.
- **The register is guessed** for pieces without one: the name first (gown, tuxedo → Ceremonial; suit, blazer,
  oxfords → Formal; sweats, swimwear, pajamas → Casual; negligee, house robe → Intimate), then the garment (bra and
  underwear → Intimate, robe → Casual), then the style (Business Wear and High Fashion → Formal, Leisurewear →
  Casual). Pieces with nothing to say (a plain tee, sneakers, a necklace) follow the outfit instead of pulling it to
  Street. Main garments lead: formal heels don't drag a gown down, flip-flops do; underthings barely count under
  clothes and set the register on their own.
- **Doors have tastes**: every seed venue likes and dislikes some tones (the Afterlife likes cool and menacing, a
  corporate gala dislikes scrappy and sleazy…). A disliked tone is noticed (⚠, still gets in); a liked one shows as a
  pass. The GM dashboard's door chips show the dress code, likes and what gets noticed.
- **Districts react**: each district type has a usual register and tones it likes and dislikes (a district's own
  `register` or `tone` fields win). They nudge the district fit, and the fit line says why ("flashy suits it").
- **Factions**: a look that leads with a faction's tones adds a weak sign to the affiliation read (it never makes a
  read on its own).
- **Types expect a register**: a new "Dress register" part in the type read (a corp suit in sweats reads less like
  one). **Disguise now checks register**: passing as a faction dressed two steps off its type costs confidence,
  in the Wardrobe's Pass as, the GM dashboard and observer reads.
- **Full read**: new Tone and Dress register sections list each piece and what it adds; register levels have their
  own colours.
- Tables live in tunables `tone` (GM Config can override). GM Tool: no longer writes a guessed register onto items
  (Foundry guesses better now); its door check uses the same name rules. Parity 409/409.
- After the live check (2026-11-12): main garments always count toward the register (as Street when they say
  nothing), so loafers under a tee no longer make an outfit Formal and a blazer over jeans reads Street; venues
  without their own taste borrow the built-in venue's (pack copies of the Afterlife, Totentanz) or their district's
  (all 411 book venues), and CSV export leaves borrowed tastes out; the Full read's Tone lists one row per tone with
  the pieces behind it.

### Full read numbers (GM 2026-11-12: "needs some more color love, especially numbers")
- Every number in the Full read is a chip: plus green, minus red; type confidence and part scores by strength; Style
  by grade, Heat and Danger by level.

### Netrunner cuts, cyberpunk cuts and fabrics, Style tab pattern and material, badge toggles, washing (GM 2026-11-12)
- **Netrunner suit cuts**: the full suit, a leotard cut ("netrunner leotard"), a shorts cut and a sleeveless cut; a
  plain leotard; a wrestling singlet (a plain "singlet" stays a vest top). "Netrunner suit" alone now reads as a bodysuit.
- **Cyberpunk cuts**: cropped jacket, high-collar jacket, techwear jacket and pants, one-sleeve top (shows a cyberarm),
  backless top (shows spinal chrome), cyber gauntlet, neck guard with ports, neural headband with cables; a new
  garment, the **pauldron** (one armoured shoulder, layer 3).
- **New patterns**: optical camo, colour-shift (chameleon), glitch, hazard stripes, kanji or graphic print. **New
  materials**: smart fabric, reflective, carbon fibre, ripstop or tech nylon.
- **Descriptions don't misfire**: description text uses stricter words than names ("easily spotted", "a quick check",
  "torn between", "shows off his chrome", "pairs with jeans", "lace-up" no longer pick a pattern or material).
- **Pattern and Material on the item's Style tab** (Colors section): pick one, or "Plain" for none; blank reads the
  name and description.
- **Badge toggles**: GM Config → Config Data → Garment icons has a chip per badge (condition, tailored, brand,
  faction, armour). Re-run "Put icons on every clothing item" to update the items' own images.
- **Washing**: a bloodied piece has a **Wash** button in the Wardrobe; it goes back to its condition before the blood
  (combat damage now remembers it), or worn.
- **Garment check** (GM Config → Config Data → Garment icons): lists clothing whose saved garment the name disagrees
  with (a "Preview Dress" saved as a shirt, a "House Robe" as a coat), each with a "Use …" button and one for all;
  close pairs (a bandanna worn as a scarf, a jacket saved as a coat) are left alone.
- Plurals: wristbands, bracelets, bangles, cuffs and anklets read as wrist pieces.
- The Style tab's Pattern and Material pickers sit in "Make and condition", beside the colours.
- 218 icons in all. Parity 400/400. **Checked live 2026-11-12**: the module loads, every world item gets a sensible
  icon spec (59 items checked), armour picks hoodie/mask/helmet by name, the Garment check finds 5 stale pieces, badge
  chips work. The Style tab pickers and the Garment check's row layout show after the next reload.

### Patterns and materials, corner badges, how it's worn, armour, and more garments (GM 2026-11-12: "All of the above")
- **Patterns and materials on every icon** (`engine/garment-texture.mjs`): the name, then the description, gives a
  pattern (tie-dye, holographic, camo, animal print, plaid/flannel/tartan, stripes, floral/Hawaiian, polka dots,
  circuit/LED, distressed/ripped) and a material (latex/PVC, chrome/metallic, sequins, mesh/fishnet, lace, fur,
  leather, denim, knit, tweed, silk/satin/velvet), drawn inside the garment's main shape in its own colours, both looks.
  Icons now carry an `<!--ncsoa-pattern-->` slot and a main-shape clip.
- **Corner badges**: worn, damaged or bloodied; tailored; a brand piece; a faction's gear (a dot in their colour);
  armour (a shield).
- **How it's worn**: jackets, coats, robes, shirts and cardigans worn closed get a closed-front icon (`--closed`);
  hoodies, parkas and raincoats with the hood lowered get a hood-down icon (`--down`) (`GARMENT_STATES`, `stateKind`).
- **Armour** gets icons too: CPR's stock armour icons count as replaceable; the name picks a look (a hoodie, a coat, a
  mask, a helmet) or the CPR type does (kevlar, light/medium/heavy armorjack, flak, metalgear, bodyweight suit, leathers,
  helmet, shield), with the armour badge. Baking covers armour.
- **Eight more garments**: eyepatch, piercing, arm warmers, leg warmers, suspenders, apron, sari, hakama.
- **50 more variants** (`tools/garment-icon-more.mjs`): Hawaiian shirt, jersey, halter, tube top, cardigan, pajamas;
  varsity, military, bolero; tactical, hi-vis, puffer and suit vests; baggy pants, overalls, bike and cargo shorts;
  jumpsuit, catsuit, wetsuit, hazmat, flight suit, netrunner suit, swimsuit, onesie; beret, cowboy hat, top hat, hard
  hat, tiara, turban, hijab, hair clips; cowboy boots, platform sneakers, slippers, skates; poncho, raincoat, shawl,
  stole; maxi and tutu skirts; ao dai, hanbok; bikini top; messenger, duffel and cyberdeck bags. 203 icons in all
  (with the worn states), each flat and detailed.
- One shared `garmentIconSpec` / `renderGarmentSvg` (services/icon-color.mjs) for the Wardrobe and the baked images.
- Parity 398/398 (new `checks/garment-texture.mjs`).

### Dresses, robes, underthings, and an icon for every variant (GM 2026-11-12)
- **Four new garments**: `dress` (torso and legs, layer 1: fills the legs on its own; a jacket or coat still goes over
  it), `robe` (kimono, yukata, haori, dressing gown: torso, arms and legs, layer 2, opens and closes, closed by
  default), `bra` and `underwear` (layer 0, covered by anything over them). Names find them: "Column Gown", "Coat
  Dress", "T-shirt dress" are dresses; "Dress shirt", "Dress shoes", "Dress coat" and "Kimono-Sleeve Wrap Top" aren't.
  Stockings, fishnets and tights read as leggings; thigh-highs as socks; garters as a belt; clutch, tote and briefcase
  as a bag; bracelets and cuffs as a wristband; bow ties and neckties as a tie.
- **72 name-picked icon variants** (`GARMENT_VARIANTS` in engine/garment-color.mjs; drawn in
  `tools/garment-icon-variants.mjs`), 120 icons in all, each flat and detailed: 11 dresses (bodycon, slip, cocktail,
  gown, qipao, sundress, shirt dress, wrap, sweater, cut-out, track), robe and kimono; bra, bralette, sports bra,
  bustier; briefs, boxers, panties, thong; stockings, thigh-highs; studded, utility and garter belts; bomber, blazer,
  biker, denim, puffer and track jackets; duster, lab coat, parka; zip hoodie, crop top, turtleneck, sweater, corset,
  blouse; cargo pants, slacks, joggers; mini and pencil skirts; heels, dress shoes, sandals, heeled boots; beanie, cap,
  bandana, helmet; visor, goggles; oni mask; clutch, tote, briefcase, belt bag; bracelet, cuff, smartwatch; fingerless
  and long gloves; bow tie; shemagh; earrings, headphones, dog tags.

### Icons in two looks, on the items themselves; outfits like Dress; a door that explains itself (GM 2026-11-12)
- **48 garment icons, two looks.** Every garment kind has its own icon now (tank, shirt, bodysuit, harness, hood,
  cloak, cape, leggings, kilt, socks, contacts, veil, makeup, wristband, watch, ring, nails, choker, chain, tie, pin,
  badge, patch, charm, sash, holster, implant cover and the rest), drawn once in `tools/make-garment-icons.mjs` and
  written as **Detailed** (`icons/garments-detailed/`: a shadow side, seams, stitching, zips, laces, a light edge) and
  **Flat** (`icons/garments/`: the original style). Module Settings → *Garment icon look* picks one (default
  Detailed). The shadow and light tones come from each piece's own colour. Shirts and undershirts the name calls a
  tee get the tee.
- **The icons are the items' real images** (setting *Garment icons on the items themselves*, on): the primary GM's
  client saves each coloured icon once (`ncsoa-icons/<look>-<kind>-<main>-<trim>.svg`, on The Forge in the asset
  library) and points the item at it, so inventories, shops, the lookbook and chat show it. Only CPR's generic icons
  are replaced; the original is kept on the item. New or restyled clothing is done as it changes; GM Config → Config
  Data → **Garment icons** checks, does every item at once, or puts the originals back. Changing the look redraws them.
- **Share look tags say what they are**: *Gives off* (the vibe), *Worth* (what everything worn adds up to, by name)
  and *Style mix* (how much the outfit sticks to one style), each with a hover explanation. The price bands are
  renamed (Rags, Thrift bin, Street standard, Sharp, Money on show, Corp-floor money, Penthouse, Old money,
  Priceless) and, with the style-mix words, editable in GM Config → Tuning → **Words on the cards**.
- **The door explains itself**: verdicts read GETS IN, IN, BUT NOTICED and TURNED AWAY, with a one-line legend under
  Run the door; each person shows every rule the door has, broken (✗), noticed (⚠) or met (✓), on the Dashboard and
  on their chat card. `evaluateGate` returns `checks` beside the unchanged `issues`.
- **Outfits like Dress**: pick an outfit on the left; the right shows its pieces (wearing, in your wardrobe, missing)
  and how it would read (type, whose, style, worth, style mix). Try it on, Wear it now, Update to what I'm wearing,
  Duplicate (a template), Rename, Delete.
- **Full read, second pass**: a summary on top (reads as, whose, here) with the style, heat and danger numbers;
  each type and faction with its description (and the faction's street look); a line on what each section means;
  red bars, brighter the stronger; a colour per section (type red, faction cyan, details amber, chrome violet).
- **Wardrobe spacing**: room between "Where you are" and the zone list.
- **Colours read the description too**: after the name, the first colour word in the description is the main colour
  and the next the trim ("sleek black boots with glowing red soles").
- **Fixed:** `compat.filePicker()` found nothing in v12 (FilePicker is a top-level class, not on globalThis), so no
  upload could work, the old "bake" included. Silver chains and white laces get a thin dark edge so they show on light
  panels. Section stripes use fixed colours (CPR's look remapped cyan and amber to red and brown).
- Parity gate 391/391 (new: `checks/card-words-door.mjs`, more garment-icon checks; the crew check compares price
  bands, not their names, see CHANGED-ON-PURPOSE.md). **Checked live 2026-11-12** in the GM's v12 world: Outfits,
  Full read, Dress spacing, the door, Words on the cards, Garment icons (R3gen's 7 pieces baked; the other 33 left for
  the GM's button), the lookbook card rendered (not posted).

### Wardrobe tabs, a full read that explains itself, searchable factions (GM 2026-11-12)
- **Wardrobe tabs** under the readouts: Dress (where you are, body zones, closet), Pass as, Outfits, Full read, and
  GM (templates and uniforms, GM only), with badges ("Pass as · Militech", "Outfits 1"). Tabs switch in place and
  each user's last tab is remembered; `openWardrobe(actor, { fold: "full" })` and the old fold names open the tab.
- **The full read explains every number**: the top three types, each with its six parts as bars and their reasons,
  and what would tip you into the runner-up; every faction your look touches, its signs and what's missing to read
  as them; then Fit here, Spotted, Threat, Recognised, Style, Drip and Concealment, each with the parts it's made of.
  Black header bars in CPR's look.
- **GM Config → Factions lists all factions** (built-ins too) with a search box (name, type, street look, family,
  description), filter chips (All, Changed, Yours, From a pack, Needs review, Built-in, Hidden) and a sort (name,
  type, family, kind, needs review first). Rows lead with "Reads as …"; built-ins can be edited or hidden in place.

### Passing as someone: the look in plain words (GM 2026-11-12)
- The look's level no longer uses the old disguise-confidence words ("blown", "suspicious") or a percentage. It
  says how well the outfit matches the part: spot on, convincing, close enough, a bit off, nothing like them
  ("Your look as Militech: nothing like them, −4 against the costume check"). Same in the Dashboard and chat card.

### Wardrobe: black structure (GM 2026-11-12)
- In CPR's look the Wardrobe now separates its parts the way CPR's light theme does: section headers are near-black
  bars with a red edge, the readout labels (The street reads, Fit here, Spotted…) are black tags, the chosen body zone
  is a black bar, box edges are darker, and the readouts' explanations use full text colour. Header colours come from
  CPR, so dark mode keeps its own tone (there the bars rely on the red edge).

### Eight more archetypes (GM 2026-11-12)
- Party Gang, Rich Kid / Trust-Fund, Full Borg / Conversion, Livestreamer / Influencer, NCPD Detective /
  Plainclothes, Mechanic, Joytoy / Doll, Fan / Groupie, each with telling garments; all 82 archetypes win their own
  outfit in both engines. The Piranhas, Eurotrashers and Albino Alligators read as a Party Gang (were Pop Idol),
  the Hellstriders as Full Borgs (were Trauma Team); the GM's pack refiles the Glitters as Livestreamers.

### Archetype rework, phases A4 and A5: a clearer type read, shown with its faction
- **A new type engine** (`engine/types.mjs`) for the new read setting: six named parts each scored 0–1 and weighted
  (style mix 35%, telling garments 15%, chrome 15%, cost 10%, armour and weapons 5%, Role 20%), parts with no data
  left out, plus a small nudge from worn or damaged pieces and tailoring. Every read carries its parts and its top
  three reasons in plain words ("Gang Colors and Urban Flash · a Fixer by Role · an outfit worth 1,755eb"). Every
  archetype wins its own outfit with and without garment data (74 of 74), by a median of 12–19 points (the classic
  engine won many by 1–3). The Classic setting and the parity gate keep the old engine.
- **Telling garments for all 74 archetypes** (`config/telling-garments.mjs`, original): a suit and tie for an exec,
  scrubs and badge for a clinic medtech, vest, holster and boots for a merc.
- Low-chrome types tolerate a couple of pieces past what's expected (everyone in Night City has a little chrome).
  The Corporate Researcher now reads apart from the Office Worker (a little bohemian, some bioware).
- **The Wardrobe** shows the type with its reasons (all three on hover), the faction line under it (red: reads as
  them; amber: wearing their signs on the wrong type; grey: might be with), and a warning when your colours belong to
  a faction this district is hostile to or whose rivals run it ("You're wearing Maelstrom's colours in NCPD turf").
- **The GM Dashboard's Scene card** shows each person's faction line next to their type, with the reasons on hover.
- Compared on the GM's world: Brandino stays a Street Fixer; Hannibal reads Syndicate Operator (was Organized
  Crime); Jamie reads Netrunner (was Street Hustler; Jamie's Role); Suta reads Junkyard Engineer (was Scavenger, a
  close second); R3gen reads Black Hat Hacker (was Combat Medic: a MedTech in Asia Pop and display chrome looks
  more like a hacker; the Role is now 20% of the read rather than the classic engine's large bonus).

### Archetype rework, phase A3: whose are you? (the affiliation read)
- **A second read next to the type** (`engine/affiliation.mjs`, 12 checks): someone reads as a faction only when its
  colours show on two or more visible pieces (a third of the coloured ones) **plus** one more sign: a motif on their
  gear, a typical piece, a brand, distinctive chrome (borgware, display chrome), gear tagged to the faction, or its
  uniform (a full uniform reads on its own). The type must fit the faction's family: Maelstrom's signs on a Street
  Fixer read "Wearing Maelstrom's signs… borrowed, not belonging", not Maelstrom. Strong colours alone are a "might be
  with" hint. Common chrome and a partial uniform add to the score but aren't enough of a sign. Motifs and brands
  count only for an observer who'd know them. Tunable (`affiliation.*`).
- **Doors, tension, district danger and observer stance use it**: a venue hostile to Maelstrom turns away people who
  read as Maelstrom, not everyone who looks like a booster; rival tension fires between people who actually read as
  rival factions. New door rule **hostileTypes** ("anything that reads as law": an archetype or its family).
- **Passing as a faction**: its signature showing raises the look's score (up to +30), so wearing their colours and
  pieces is what makes a disguise convincing.
- **World setting "How factions are read"**: Type plus affiliation (default) or the Classic single read, kept while
  play-testing. Archetype reads now carry their family (`parent`).

### Archetype rework, phase A2: faction signatures
- **Every faction can have a signature**: how the street spots one of them besides their general type. Its colours
  (`palette`, as before) plus `signature`: motifs (words on their gear), up to four typical pieces (garment, style,
  note), brands, chrome they show, a linked uniform, a note. Pure shape and cleaning in `engine/signature.mjs`
  (4 checks). Phase A3 will read them: a faction only when its colours plus one other sign show.
- **Faction editor: "How the street spots them"** with searchable pickers for garments, styles, brands, chrome and
  uniform. Drafts carry the fields they guessed; a **Reviewed** box clears the warning, and the Factions tab marks
  every faction whose signature still needs checking.
- **The module's own 18 factions ship with signatures** (original content; colours only for the three with a real
  dress code: the Church of the Resurrection, Data Runners, Corporate Fleet). Book factions' signatures are drafted
  into the GM's private pack, never the module.
- Signatures travel in content packs and the CSV export (round trip checked on all 122 factions).

### Archetype rework, phase A1 (the GM accepted the proposal 2026-11-12)
- **Look-alike archetypes told apart.** Built from its own profile, every archetype now wins its own read: 74 of 74
  (before: 65 of 71). Each change follows the archetype's description: the Corporate Chaplain dresses modest and
  cheaper than a Corporate Suit; the Corporate Technician has visible tool chrome; a Solo Bodyguard wears a good suit
  while Deputized Security and NCPD wear the uniform and a visible vest; the Solo Assassin blends in and doesn't flash
  corp money; the Power Broker keeps a foot in the street (and a 6,000eb ceiling) while the Corporate Handler stays a
  corporate insider; the Exec Power Broker leads with high fashion; the Pop Idol is stage Asia Pop, the Licensed
  Companion discreet luxury, the Brand Rocker sponsor streetwear; Trauma Team's armed crew has combat chrome and
  armour, its medic bioware. A new check (checks/archetype-separation.mjs) keeps every archetype winnable.
- **Three everyday archetypes:** Bartender / Service Staff, Salaryman / Commuter, Tourist / Out-of-Towner. Every
  civilian and everyday archetype stays (the GM's favourites).
- **The Role table now places the five groups it never mentioned** (athlete, clergy, courier, academic, chromer), so
  a character's Role can pull toward or away from them.
- **Tombstone Preservers read as Solo Bodyguards** (bald heads, dark tailored suits, martial-arts Solos), not rebel
  rockers.

### Readability, passing as someone, venues and spreadsheets
- **Passing as someone now depends on the look.** Before, every faction gave the same odds: only a registered uniform
  changed the roll. Now how well the outfit reads as the faction (the disguise-confidence score, gear and uniform
  included) sets a band — deep cover, convincing, passable, suspicious, blown — and the band is a modifier on the
  observer's Perception (costume) check only; Human Perception (who you are) is still Acting alone. Tunable
  (`red.disguise.lookMods`). The Wardrobe, the Dashboard's Disguise tab and the chat card show the look, both DVs and
  what to wear more or less of.
- **More contrast in CPR's look**, light and dark: near-black secondary text (about 10:1 on the panel, from 5:1),
  firmer rules, deeper greens and ambers; in dark mode a lighter red (CPR's own is 2.6:1 on charcoal) with dark text on
  red fills. Nothing in the Wardrobe goes under 11px (the slot list's item names were under 9px).
- **Every dropdown is searchable**, in every module window and dialog (`data-native` opts out). Several-choice lists
  (shop styles, trend styles) are a filterable checklist instead of ctrl-click.
- **Twenty generic venues** (original): dive bar, street food, night market, mall, nightclub, VIP club, underground
  rave, fixer bar, gang hangout, corporate lobby, upscale and capsule hotels, gallery opening, corporate gala,
  ripperdoc, braindance parlour, gym or dojo, church or temple, NCPD precinct, checkpoint.
- **Venues have a district** (optional `district` on a gate). Every venue list groups by district (the scene's own
  first, then "Anywhere", then the rest; search matches district names), and picking a venue fills in the scene's
  district if it has none.
- **Spreadsheets.** GM Config → Config Data → Spreadsheets exports venues, districts, factions, brands, shops, trends
  or uniforms as CSV (one row each; nested fields as dot columns; lists in one cell split by semicolons) and imports
  one back: a preview lists new and changed rows, unchanged rows are left alone, changed ones are saved as the GM's
  own version. Excel-safe (BOM, CRLF, semicolon-separated sheets read too). Pure in `services/csv.mjs`, 7 checks.

### Design pass 3
- **Matches Cyberpunk RED everywhere.** The "Look" setting (per player, default on) now covers every window, dialog,
  the item Style tab and every chat card, old ones included: CPR's light theme or its dark mode, whichever is set,
  with CPR's header bars and red accents. Night City look stays one click away.
- **GM Dashboard reorganised:** one job per tab (Scene, Door, Disguise, Tension); Tuning and Help in the header; the
  district and venue are picked on the Scene card (saved on the scene); People / Heat map switch; pins open under each
  person instead of one long list (which also fixes the overlapping "Reads as" box).
- Faction rows no longer list the pack's bookkeeping fields as changes.

### Design pass 2
- **One look everywhere.** Wardrobe, GM Dashboard, GM Config, every chat card, the item Style tab and the token HUD
  share one set of pieces (`styles/soa-design.css`): cut-corner boxes with the diagonal edge drawn, tiles for people,
  factions and venues, and one verdict stamp per result (FITS, STANDS OUT, HOLDS, SEEN THROUGH, LET IN, FLAGGED,
  TURNED AWAY …).
- **Searchable lists.** Long dropdowns (factions, venues, archetypes, styles) become a picker you can type into.
- **Disguise odds.** The Pass-as card and the Dashboard show how often a disguise holds, from RED's d10 (ties hold).
- **RED dials in plain words.** Spot DVs, "known on sight" Rep, the Facedown band and the fit thresholds now sit at
  the top of GM Config → Tuning.
- **README screenshots** (`docs/screenshots/`, repo only; not in the release zip).
- **The item Style tab, reorganised.** It now answers the GM's questions in order: how it reads (always at the top),
  where it's worn (body zones, garment, layer, open or closed), what it says (tags with a 3-step strength, brand, dress
  register), make and condition (where the Tailor button now lives), and fine-tuning (folded). Players see a read-only
  summary plus the Tailor; a world setting lets them edit. New fits: skin-tight, slim, loose (a label only for now).
- **The Tailor** is a job list (recolour, retailor, repair or distress, modify, fake a label from the brand list) with a
  running summary, in the same look as the tab.
- **Fit hides or shows a weapon:** a loose or oversized layer hides a holster even worn open; a skin-tight or slim one
  shows its outline even closed (`red.conceal.looseFits` / `tightFits`).
- **Small fixes:** the default scoring preset is called Standard; a door no longer lists one chrome problem twice;
  modification chips in the Style tab add and remove their effects like the Tailor; "Reset all to defaults" and
  deleting a trend now ask first; dialog buttons size to their text (the faction editor's were huge).
- **The GM approves Tailor work** (world setting, on by default). A player's "Send to the GM" posts a card whispered to
  the GM and the player; Approve does the work on the item as it is then, Turn down marks it. Off: players' work
  happens straight away.
- **Searchable lists open on top.** The open list is lifted out of the cut-corner boxes, so it no longer drops behind
  the folds below it or gets clipped, and flips upwards near the bottom of the screen.
- **Chat buttons:** each feature now marks a chat message separately, so one card feature can't block another's buttons.
- **The item Style tab matches the Cyberpunk RED sheet** by default and follows CPR's light or dark theme. A per-user
  setting ("Item Style tab look") brings back the Night City look.
- **Door fix:** a clean pass no longer lists the engine's "all clear" line as an issue (Dashboard and the door card).
- **Fonts bundled:** Saira Extra Condensed, Chakra Petch and Barlow (SIL OFL 1.1, licences in `fonts/`). Docs: README rewritten around the readouts; `docs/gm-guide.md`.

### Release hardening and layered try-on
- **Known For reports are checked by the GM.** A player's public read used to be counted on the client's word
  (any actor, any archetype). Now the GM's client counts it only if the player owns the reading character and isn't
  building their own reputation, at most once a minute per reader and target (`knownFor.minSecondsBetween`), and
  it works out the archetype itself from the target's look.
- **Names are escaped** wherever they go into dialog HTML (Wardrobe, Shop, Style Checker, scene tags):
  `compat.mjs esc()`.
- **Try-on is by body slot, not CPR clothing type.** CPR files a tank top, a shirt and a hoodie all as "top", and a
  jacket and a coat both as "jacket", so trying on one used to take the other off. Staging now keys on the body slot
  (`wardrobe-staging.mjs stagingKey`), and stackable slots (necklace, chain, ring, wristband, watch, pin, badge,
  patch, charm) hold several pieces at once. Saved outfits keep working. Checked live: Brandino's vest comes off and
  his tank stays on.
- "Tank" on its own now reads as an undershirt.

### Design pass 1 — controls that slipped back to default skins (checked live in Foundry v12)
- **Cyberpunk RED's own stylesheet** paints every window's buttons and inputs light grey with black text and a red
  hover, through its own variables. Inside the module's windows and chat cards those variables now point at the
  module's palette, and the module's accent rules (selected zone, active tab, toolbar buttons) are raised above
  CPR's so they keep their look. Found by checking each control against the live cascade: 21 rules were losing.
- `color-scheme: dark` in the module's windows, so unchecked checkboxes, number spinners, colour pickers and
  scrollbars draw dark. Checkboxes use the module's cyan; colour pickers and chat-card buttons are skinned.
- Foundry core's `button { width: 100% }` no longer stretches toolbar and Wardrobe buttons.
- The faction editor opens taller; the GM Dashboard is titled "Style Over All — GM Dashboard"; the door check reads
  "Style 175, below the door's minimum of 300" (it was printing style ratings as money).
- Fix: `arasaka_covert` is renamed to `arasaka` (that entry *is* "Arasaka (Covert Operations)"), not dropped, so
  Corporate Black Ops is allied with Arasaka again.

### R5 — v13 readiness
- `scripts/compat.mjs` handles the v13 changes that would break the module (namespaced globals, the chat-card hook
  rename, scene controls as objects, the AppV2 Token HUD, AppV2 actor and item sheets, AppV2 windows in live refresh).
  The window classes stay V1 (still supported on v13) until the in-world test; the order is in `docs/appv2-migration.md`.
- `module.json` stays `verified: "12"` until it's run on v13 (Cyberpunk RED isn't there yet). *Done 2026-12-10: verified 13.*

## [Unreleased] — R4: content packs

- **Content packs** (GM Config → Config Data → Content packs; `services/content-pack.mjs` pure,
  `content-pack-io.mjs` Foundry): import one JSON file of factions, districts, venues, brands, shops, trends,
  uniforms and clothing into a world. Everything is tagged with the pack's id, so re-importing replaces the old
  version (entries it dropped go too) and **Remove** takes out exactly what it brought. *Keep my own changes*
  protects the GM's work, and a GM edit to a pack entry makes it theirs. Clothing goes into a world Item folder named
  after the pack. **Export my homebrew** downloads the GM's own work as a pack.
- **Where you are**: districts can carry a `securityCode` and `streetRules`, and venues their door notes. The
  Wardrobe has a *Where you are* fold, the GM Dashboard's Scene tab shows them, and `getStyleSummary`'s `context`
  carries them (`engine/summary.mjs sceneContext`).
- Factions can carry `identifiers` (their street look); the faction editor has a *Street look* field.
- The GM's private Night City 2045 pack is built from the book (in summaries, with page references) and kept outside
  this repository. It is never part of the release.

Gate 353/353.

## [Unreleased] — R3: the windows

- **One Wardrobe** (the v22 design). Top: *Seen by* (anyone on the scene, the street, or a faction) and five
  readouts that change as you try things on: what they read you as and why, **Fit**, **Spotted** (DV), **Threat** and
  **Face**, with "was …" while you're previewing. Middle: a rail of body zones (Head, Face & eyes, Neck, Torso,
  Arms & hands, Waist, Legs, Feet) and the open zone's **layer stack**, outer first, with coverage pips, the
  open/closed (hood up, mask on …) toggle, and SHOWS / PARTLY SHOWS / COVERED. Concealed weapons show whether a
  closed layer hides them or they print. The closet lists that zone's pieces with WEAR. Folded and closed by
  default: **Pass as someone** (the Acting roll, with a *Roll Acting* chat card), Outfits, GM templates and uniforms,
  and *The full read* (the old style, heat and danger cards, archetypes, chrome).
- **Slot defaults** (plan §12): plain CPR clothing gets a slot from its name or CPR type ("Grey Trench Coat" →
  coat, "Black Hoodie" → overshirt), plus a body region, layer and coverage. So a CPR jacket covers the tee under
  it, and closing it hides a holster. Authored Style-tab values always win.
- **Coloured garment icons** (plan §13): 21 original icons (tee, hoodie, jacket, coat, vest, pants, shorts, skirt,
  boots, sneakers, hat, glasses, mirrorshades, mask, respirator, gloves, necklace, belt, bag, backpack, scarf)
  replace CPR's generic clothing icons in the Wardrobe. Colour comes from the Style tab, then the item's name
  ("black jeans" is black, "denim" is blue), then its faction's palette, then its CPR style, plus a small per-item
  shade shift. Custom item art is never replaced. Setting: *Coloured garment icons*.
- **GM Dashboard: three tabs** — **Scene** (everyone's Reads as / Fit / Spot DV / Threat / Heat for the scene's
  district and venue, then folded sections for the heat map, Pins and Faction tension), **Door** (the venue check)
  and **Disguise** (now shows each PC's Acting roll). Help is the header "?".
- **Chat**: a disguise-roll card (RED d10); the token-scan read card adds Spot DV and Threat.
- **Parked behind settings**: the classic Style Checker with The Garden and Crew tabs (off; the sheet's Style button
  and `api.openStyleChecker` open the Wardrobe), the Shops button (off), faction tension (on).
- **Folds and scroll survive live refreshes** (Wardrobe and GM Dashboard).
- **Theme reach**: 159 raw colour values in the stylesheets now go through the `--ncsoa-*` tokens (a new
  `--ncsoa-orange` covers the GM accent), so `api.setTheme` restyles every window. About 40 neutral overlays and
  chart one-offs stay as they are.
- Player tooltips no longer cite rule sections.

Gate 346/346. Not yet run in Foundry.

## [Unreleased] — R2: the style summary API

- **`api.getStyleSummary(actor, opts)`** (`engine/summary.mjs` + `services/style-summary.mjs`): about 1 KB of plain
  data covering what they take you for (gated by the observer's lens), fit here, Spot DV, heat band, threat,
  recognised, drip class, vibes, concealment, the outfit by slot, and an optional disguise. It defaults to the
  observed view, the street as observer, and the active scene's district and venue tags. Cached per actor revision:
  live refresh invalidates it on changes that matter, a change by anyone on the scene invalidates the room, and
  module settings or scene tags invalidate everything.
- **`styleSummaryChanged` hook**: debounced per actor, with the list of changed fields; computed only while
  something listens. **`styleCheckerThemeChanged`** fires on `api.setTheme`.
- **Bands, not colours**: the summary carries bands only; `api.metricBands(key)` gives a metric's live thresholds.
- **Openers focus the open window** and take options: `openWardrobe(actor, { observer, slot })`,
  `openStyleChecker(actor, { tab, observer })` (a plain tab string still works).
- **Observer picker**: the people on the scene come first, then factions grouped by family (Gang, Corpo, Lawman …),
  A–Z. `api.observerOptions(actor)`, `api.sceneActors()`, `api.computeFit`, `api.computeDisguiseRoll`.
- **Theme hook**: `api.setTheme(name)` sets `:root[data-ncsoa-theme]` for a skin to restyle the windows through the
  `--ncsoa-*` tokens. Still to do: about 190 raw colour values in the stylesheets bypass the tokens (R3).

Gate 338/338.

## [Unreleased] — R1: the table readouts in Cyberpunk RED's numbers

Engine only (`engine/red-reads.mjs`, pure and explainable, all numbers in Tuning → `red`); the windows show them in
R3. Every read now carries `reads.red`:
- **Spot DV**: the Perception DV to pick you out of a crowd, by heat band (Cold 17, Warm 15, Hot 13, Blazing 9).
- **Threat**: low, moderate, high, extreme. High and up gives +1 to Facedown (COOL + Rep + 1d10).
- **Recognised**: RED core p.193. A stranger has heard of you on a 1d10 roll under your Rep; at Rep 7 you're known
  on sight, which beats any outfit. The on-sight Rep is a dial.
- **Drip class**: the RED price category (Cheap … Super Luxury) of your three priciest *visible* pieces; counts
  branded pieces, including CPR's own `system.brand`.
- **Concealment**: a concealed weapon or armour piece needs a closed outer layer. An open jacket *prints*; no
  covering layer means it's exposed. Spotting it is opposed Conceal/Reveal Object.
- **Cyberlimb coverings**: an installed RealSkinn covering reads one cyberlimb of its type as flesh; SuperChrome
  reads one as flashier.

With context (`services/red-context.mjs`):
- **Fit** (`computeFit`): fits / even / stands out for a district, a venue's door rules and a faction observer.
  Fits gives +1 complementary to Persuasion, Bribery, Trading and Conversation. What "stands out" does is a new
  world setting: the GM's call (default), a flat penalty, or a DV step.
- **Disguise roll** (`computeDisguiseRoll`): passing as a faction is an Acting roll (COOL + Acting + 1d10) that sets
  the DV. A full set of the group's pieces adds +1. The observer rolls Human Perception (who you are) or Perception
  (the costume).

Also: style scans use RED's die (a 10 explodes, a 1 fumbles) and RED's DV ladder (13 / 15 / 17; the first step was
12). `effectiveStats` now reports Acting, Human Perception and Conceal/Reveal Object. The legacy reads are
unchanged, so the default scoring preset is still the "Classic" one. Gate 334/334.

## [Unreleased] — fixes after 0.1.0

### Fixed
- **Heat: false "style outlier" heat.** The heat read compared your style *rating* against the room's average
  worn-clothing *cost* (two different units), so a character standing alone picked up outlier heat. It now compares
  your scene score with the room average, as the original macro did, and you always count as part of your own room
  (a character without a token no longer scores 0). (`services/style-reads.mjs`)
- **Stashed gear read as carried.** Weapons and armor marked *owned* in CPR (yours, but not on you) counted as visible
  weapons for heat and danger, or as concealed. Only *equipped* and *carried* gear counts now. (`engine/collect.mjs`)
  Ammo is unchanged: CPR ammo items have no equip state, so stashed grenades can't be told apart from carried ones.
- **Cyberware Humanity cost.** CPR stores `humanityLoss: {static, roll}`; the adapter read `total`/`base`, so every
  piece fell back to the default cost. It now reads `static` (a real 0 for fashionware stays 0); older data keeps the
  old fallback chain. (`data/cpr-adapter.mjs`, `engine/cyberware.mjs`)
- **"Party" and "the room" were every token on the map.** Containers, Black ICE, demons and hidden tokens joined the
  crew, the heat room and the observer list. Now one helper decides who's on the scene: people only (character, mook),
  no hidden tokens, a linked PC with two tokens counts once, and each unlinked mook token is its own person (so a GM
  override on one ganger writes to that token, not the base actor). The Wardrobe now reads the room live instead of
  freezing it when the window opened. (`services/scene-actors.mjs`, the three apps, `services/observers.mjs`)
- **Wardrobe "as they see it" ignored the staged outfit for brands.** The observer lens and quick reads looked up
  the committed items; reads now carry the item set they were built from. (`services/style-reads.mjs`, `observers`,
  `quick-read`)
- **Duplicate windows.** Opening the Style Checker or Wardrobe again for the same character made a second window with
  the same DOM id; it now focuses the open one (and keeps the Wardrobe's staging).
- **Broken faction keys in the seeds.** `scavengers` → `scavvers` and `wraiths` dropped (scene gates);
  `the_andersons` → `andersons` (Piranhas' rival); `arasaka_covert` → `arasaka` (it *is* "Arasaka (Covert
  Operations)"); the duplicate `culper_ring` entry
  removed. These never matched, so the rules using them were dead. Still undefined, pending a decision:
  `scythe_security`, `sk_security`, `los_perros_guardianes`, `netwatch`. A gate check now fails on any other
  undefined key. Note: a world that saved its own copy of factions/gates keeps its saved copy.

### Added
- **Homebrew factions** (GM Config → Factions → *Your factions*): make new factions, change built-in ones, or hide
  them in your world. The editor covers name, what they read as, description, how hard they are to fake, rivals
  (set on both sides) and allies, and, folded away, their look (style leanings, colours, chrome) and money and
  armour. Each row can be edited, undone, brought back or deleted.
- **Custom content (schema 3).** Your factions, and later your districts, venues and brands, are stored apart from
  the built-in lists, keeping only what you changed. Module updates now reach every world without touching your
  work. Before this, the first save froze a world on that version of the built-in lists.

- **20 Night City 2045 factions:** Scythe Security, SK Securities, Los Perros Guardianes, Netwatch (these four were
  referenced but never defined, so their rules were dead), the Julliard Guild, MAX-TAC, Ward Security, Protective
  Lightning, McCain Security, the NorCal Marshal Service, the San Luis Obispo County Sheriff, Tanson, Sanroo,
  Tyger Phoenix, the Hellstriders (Firestation #1), Snake Nation, Jodes, Vyriy, the Pochinko Clan and the Dorado Clan.
  Descriptions are original summaries; book pages sit in code comments.

### Changed
- **2045 pass: no more 2077 references.** Lizzie's Bar (the Mox) removed; "Corpo Plaza Restaurant" is now "Executive
  Restaurant"; "Valentino captains" → El Norte lieutenants; Trauma Team "Platinum" → Executive; 6th Street is based at
  The Armory in North Heywood. Old Japantown, Lazarus and the University District use their 2045 names.
- **District friends and foes corrected** against Night City 2045: South Night City, NorCal, Downtown, Old Japantown,
  North Heywood, University District, Pacifica, Reclamation Zone, Heywood Docks and the Hot Zone. For example, Zoners
  are now South Night City's allies, and the Inquisitors are hostile in North Heywood. Netwatch now counts at the
  Afterlife's door (its gate already listed them).
- The golden parity checks now run on a frozen copy of the released data (`tests/fixtures/legacy-seeds/`), so they
  keep proving the engine matches the macro while the content improves. `CHANGED-ON-PURPOSE.md` there lists every
  content change.
- **Migration 003** (runs once for the GM, after the automatic backup): converts a world's saved factions,
  districts, venues and brands into custom content. Entries identical to any released version are dropped, so the
  world gets the fixed built-ins; your real changes and homebrew are kept; old faction keys are cleaned. The old
  saved copies stay untouched in the world settings. The Config Data tab no longer lists them; *Custom Content*
  replaces them there (export and reset).

### Performance
- Live refresh no longer repaints on every actor update: HP changes repaint only when a wound band (25/50/75 %) is
  crossed, and token setup, ownership, death saves, armour SP, Luck and other modules' flags never repaint. The GM
  Dashboard only repaints for people on the scene. Tokens joining, leaving or being hidden do repaint the room-aware
  windows. (`services/refresh-filter.mjs`, `hooks/live-refresh.mjs`)
- Tunables with a GM preset are merged once and cached until the overlay changes (was re-merged dozens of times
  per read). The GM Dashboard's Help tab no longer runs the whole pipeline.

Parity gate 313/313 (303 + 10 new checks: scene actors, staged lens, config integrity, refresh filter).

## [Unreleased] — 0.1.0 (first public cut)

The full conversion of the play-tested Style Checker macro into a proper module, M0–M8.

### Engine & data
- Pure, explainable read engine (archetypes · heat · danger · disguise · district fit · crew · scene gates · perception tiers), parity-gated against the original macro (`npm test`, 200 checks).
- `styleData` item flags with **dual-read forever**: legacy `sc.*` Active-Effect items keep working; flags win when both exist. Migration 002 converts on demand (world / folder / actor scoped, dry-run first) and never changes a computed result.
- All formula constants in GM-tunable settings; world settings are the source of truth with versioned, auto-backed-up migrations.

### Apps
- **Style Checker** (5 tabs) incl. **The Garden** — Ziggurat's social network: profile, follower count driven by heat + reputation + style, reactive feed, trends, sponsored ads.
- **Wardrobe** — slot grid · live engine preview · closet; stage→preview→apply; outfit presets; GM quick-dress templates; uniforms (recognition + disguise hooks); tailor flow (recolor / fit / modifications / distress / counterfeit).
- **GM Dashboard** (5 tabs) — party/scene readouts, scene gates with **live gate runs** (whispered verdict cards + player pings), disguise detector with gear/uniform injections, faction tensions.
- **Shops** — GM-authored vendors selling real items (query + hand-picked stock), CPR wealth-ledger purchases, fashion-trend pricing.
- **Item Style Tab** — dropdown authoring of the full styleData schema with a live cascade preview and one-click `sc.*` conversion.

### Live layer
- Live refresh of open windows on equip changes; scene district/gate tags with auto-arm; token-HUD **Scan Style** (perception-gated tiered reads); combat dirties gear; "Known For" street reputation.

### Content
- **Night City Catalog** compendium: an original starter wardrobe across three house brands (Ofuda · Brass Lotus · Rustwerk), every piece pre-flagged with styleData.
