# Seed content changed on purpose (vs the frozen legacy seeds)

## R0 (2026-11-11)
- Scene gates: `scavengers` → `scavvers`; `wraiths` dropped.
- Factions: `the_andersons` → `andersons` (Piranhas' rival); `arasaka_covert` → `arasaka` (Corporate Black Ops
  allies; the arasaka entry is labelled "Arasaka (Covert Operations)"); the duplicate `culper_ring` entry removed.

## 2045 pass (2026-11-11), checked against Night City 2045
- Removed 2077-only content: the Lizzie's Bar gate (the Mox); "Corpo Plaza Restaurant" renamed "Executive Restaurant"
  (key kept); "Valentino captain(s)" → "El Norte lieutenant(s)"; Trauma Team "Platinum" → "Executive" (faction and
  comment text); 6th Street now based at The Armory in North Heywood, logo on military-style patches.
- Naming: "Japantown" → "Old Japantown"; "Lazarus Group" → "Lazarus"; "University City" → "University District".
- 20 factions added: scythe_security, sk_security, los_perros_guardianes, netwatch, julliard_guild, max_tac,
  ward_security, protective_lightning, mccain_security, norcal_marshals, slo_county_sheriff, tanson, sanroo,
  tyger_phoenix, hellstriders, snake_nation, jodes, vyriy, pochinko_clan, dorado_clan. Allies added: consortium +vyriy,
  skiv_family +sk_security, zoners +jodes.
- Districts: South Night City (friendly zoners/deadwoods/sinful_adams; hostile kill_krashers/bozos), NorCal (Militech
  friendly, not controlling), Downtown (Eastern Tigers and Skiv hostile; Julliard Guild friendly), Old Japantown (Sanroo
  controlling; Kanzaki no longer friendly), North Heywood (Inquisitors hostile), University District (Bozos hostile
  instead of Iron Sights), Pacifica (+Tanson, Jodes, Protective Lightning), Reclamation Zone (+Dorado Clan), Heywood
  Docks (+Snake Nation), Hot Zone (Reckoners no longer friendly).
- Effect seen in the golden data: a character reading as Eastern Tigers is now unwelcome in Downtown (was friendly).

## Card words (2026-11-12)
- Price bands (`ratings.dripTiers`) renamed, no emoji (GM: "fun but not corny"): Rags, Thrift bin, Street standard,
  Sharp, Money on show, Corp-floor money, Penthouse, Old money, Priceless. Same cut-offs, tiers and grades. The crew
  parity check compares the band, not its name. The GM can rename them in GM Config → Tuning → Words on the cards.
- New `ratings.cohesionWords` (the style-mix words on the Share look card); the cohesion LABELS are unchanged.
