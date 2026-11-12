# Changelog — Night City: Style Over All

## 0.2.0 — not yet released (the rework, R0–R5)

Everything below marked *Unreleased* ships as 0.2.0. Checked in the GM's own Foundry v12 world (R0–R4 tested by the
GM; both design passes checked live). The GM's private pack imports cleanly (checked 2026-11-11). Licensed MIT (`LICENSE`, shipped in the release zip). **Still owed before tagging:** a player-to-GM Tailor request tried with a real
player login.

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
- `module.json` stays `verified: "12"` until it's run on v13 (Cyberpunk RED isn't there yet).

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

- **One Wardrobe** (the Demiurge v22 design). Top: *Seen by* (anyone on the scene, the street, or a faction) and five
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
