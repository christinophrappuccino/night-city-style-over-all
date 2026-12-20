# Legacy seeds (frozen, v0.1.0 / Phase 82 data)

The **golden** parity checks (outputs captured from the reference macro: archetypes, districts, crew, danger,
disguise, heat, profile, recommendations) prove the ENGINE matches the macro **given the macro's data**. They import
these frozen copies, so editing the shipped content in `scripts/config/` (the 2045 pass, new factions, friend/foe
fixes) doesn't read as an engine regression.

Content changes made on purpose are listed in `CHANGED-ON-PURPOSE.md` next to this file. The live seeds are
checked separately (`checks/config-integrity.mjs`, `checks/registry-overlay.mjs`).

Copied from git HEAD on 2026-11-11 (commit 1d811d8). Never edit these files.
