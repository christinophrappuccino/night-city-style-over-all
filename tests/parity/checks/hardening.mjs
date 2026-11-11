/**
 * checks/hardening.mjs — release hardening: the GM checks a player's Known For report; names are escaped in HTML.
 */

import { checkReadReport } from "../../../scripts/services/known-for.mjs";
import { esc } from "../../../scripts/compat.mjs";
import { TUNABLES_DEFAULTS } from "../../../scripts/config/tunables.mjs";

export default function hardeningChecks() {
  const T = TUNABLES_DEFAULTS;
  const player = { id: "u1", isGM: false };
  const owns = (owners) => ({ testUserPermission: (u) => owners.includes(u.id) });
  const scanner = { id: "pc", ...owns(["u1"]) };
  const target = { id: "npc", ...owns([]) };
  const own = { id: "pc2", ...owns(["u1"]) };
  const r = (p) => checkReadReport({ sender: player, scanner, target, now: 1_000_000, ...p }, T).reason;
  return [
    {
      name: "hardening — a player's read report counts only if they own the reader, it isn't their own character, and not too often",
      actual: {
        ok: r({}),
        notMine: r({ scanner: { id: "x", ...owns(["u2"]) } }),
        ownRep: r({ target: own }),
        tooSoon: r({ lastAt: 1_000_000 - 10_000 }),
        later: r({ lastAt: 1_000_000 - 120_000 }),
        gm: checkReadReport({ sender: { id: "g", isGM: true }, scanner, target }, T).reason,
        noTarget: r({ target: null }),
      },
      expected: { ok: null, notMine: "sender doesn't own the scanner", ownRep: "can't build your own reputation", tooSoon: "too soon", later: null, gm: "no sender", noTarget: "no target" },
    },
    {
      name: "hardening — esc() makes names safe in dialog HTML",
      actual: [esc(`<img src=x onerror="alert(1)">`), esc("Bob & 'Sue'"), esc(null)],
      expected: ["&lt;img src=x onerror=&quot;alert(1)&quot;&gt;", "Bob &amp; &#39;Sue&#39;", ""],
    },
  ];
}
