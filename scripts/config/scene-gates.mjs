/**
 * config/scene-gates.mjs — seed defaults (guide §5.3).
 *
 * Lifted VERBATIM from stylechecker2_0_Phase82.js
 * StyleDataManager.getDefaultSceneGatesData(). Do not hand-edit — regenerate via
 * tools/extract-config.mjs if the reference macro changes.
 *
 * HAND FIXES (2026-11-11, R0; re-apply if regenerated): "scavengers" → "scavvers" (the real faction key)
 * and "wraiths" dropped (no faction entry; a 2020 gang). Undefined keys never match, so those rules were dead.
 * 2045 PASS (2026-11-11): Lizzie's Bar (a 2077 Mox venue) removed; "Corpo Plaza Restaurant" (a 2077 place name)
 * renamed to a generic executive restaurant (key kept: corpo_restaurant).
 *
 * GENERIC VENUES (2026-11-12): twenty generic_* doors (dive bar, nightclub, corporate lobby, gala, checkpoint…), original
 * content added by hand below the macro's venues; re-apply if regenerated.
 *
 * Top-level keys: 1.
 */

export const SCENE_GATES = {
      gates: {
        "afterlife": {
          name: "The Afterlife",
          icon: "fa-skull-crossbones",
          description: "Legendary fixer bar. Only edgerunners with rep get in.",
          criteria: {
            minStyleScore: 300,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: ["businesswear"],
            factionCheck: null,
            hostileFactions: ["ncpd", "netwatch"],
            visibleChromePolicy: "preferred",
            visibleWeaponsPolicy: "tolerated",
            concealedWeaponsPolicy: "allowed",
            minTier: 3,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: null,
            minCool: 4,
            minRep: 3,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            notes: "Edgerunner look expected. Corpos get side-eye. Need rep to get past Rogue's bouncers."
          }
        },
        "corpo_restaurant": {
          name: "Executive Restaurant",
          icon: "fa-utensils",
          description: "High-end executive dining. Formal only.",
          criteria: {
            minStyleScore: 500,
            maxStyleScore: null,
            requiredStyles: ["highFashion", "businesswear"],
            bannedStyles: ["gangColors", "nomadLeathers", "bagLadyChic"],
            factionCheck: null,
            hostileFactions: ["maelstrom", "scavvers"],
            visibleChromePolicy: "banned",
            visibleWeaponsPolicy: "banned",
            concealedWeaponsPolicy: "tolerated",
            minTier: 5,
            maxVisibleChrome: 0,
            minVisibleChrome: null,
            dressCode: "formal",
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: 4,
            minWS: 3,
            notes: "No visible chrome, no visible weapons, formal wear required. Grooming and style knowledge expected."
          }
        },
        "totentanz": {
          name: "Totentanz",
          icon: "fa-fire-alt",
          description: "Maelstrom territory. Chrome is king.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: 2000,
            requiredStyles: [],
            bannedStyles: ["highFashion", "businesswear"],
            factionCheck: "maelstrom",
            hostileFactions: ["arasaka", "militech", "ncpd"],
            visibleChromePolicy: "required",
            visibleWeaponsPolicy: "tolerated",
            concealedWeaponsPolicy: "allowed",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: 2,
            dressCode: null,
            minCool: null,
            minRep: null,
            maxRep: 6,
            minGrooming: null,
            minWS: null,
            notes: "Visible chrome preferred. Corpo looks get hostility. High-rep targets draw unwanted attention."
          }
        },
        "tyger_dojo": {
          name: "Tyger Claw Dojo",
          icon: "fa-torii-gate",
          description: "Tyger Claw territory. Wrong colors mean confrontation.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: null,
            requiredStyles: ["asiaPop"],
            bannedStyles: ["gangColors"],
            factionCheck: "tyger_claws",
            hostileFactions: ["maelstrom", "sixth_street"],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "banned",
            concealedWeaponsPolicy: "tolerated",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: null,
            minCool: 3,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            notes: "Faction check active. Wrong affiliation = confrontation. Keep your composure."
          }
        },
        // ── GENERIC VENUES (2026-11-12) — original content: a door for any kind of place, in any district. ──
        "generic_dive_bar": {
          name: "Dive Bar",
          icon: "fa-beer",
          description: "Sticky floors, cheap synthahol, nobody asks.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: 1500,
            requiredStyles: [],
            bannedStyles: [],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "tolerated",
            concealedWeaponsPolicy: "allowed",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: "none",
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 2,
            notes: "Anything goes. Show up too polished and the regulars wonder who sent you."
          }
        },
        "generic_street_food": {
          name: "Street Food Stall",
          icon: "fa-utensils",
          description: "A noodle cart or taco window with a crowd around it.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: 1200,
            requiredStyles: [],
            bannedStyles: [],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "tolerated",
            concealedWeaponsPolicy: "allowed",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: null,
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 2,
            notes: "No door at all. A sharp suit gets stares and a quick serve."
          }
        },
        "generic_night_market": {
          name: "Night Market",
          icon: "fa-store",
          description: "Stalls, haggling and lights strung between buildings.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "tolerated",
            concealedWeaponsPolicy: "allowed",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: null,
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 2,
            notes: "Everyone's welcome if they're buying. Stallholders clock money and trouble on sight."
          }
        },
        "generic_mall": {
          name: "Shopping Mall",
          icon: "fa-shopping-bag",
          description: "Clean floors, piped music, rent-a-cops.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [
              "bagLadyChic"
            ],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "banned",
            concealedWeaponsPolicy: "allowed",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: "casual",
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 1,
            notes: "Mall security moves on anyone who looks homeless or armed."
          }
        },
        "generic_nightclub": {
          name: "Nightclub",
          icon: "fa-music",
          description: "A mainstream club with a line outside.",
          criteria: {
            minStyleScore: 200,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [
              "bagLadyChic"
            ],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "banned",
            concealedWeaponsPolicy: "tolerated",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: "on-trend",
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 2,
            notes: "The bouncer wants to see some effort. Visible weapons stay outside."
          }
        },
        "generic_vip_club": {
          name: "VIP Club",
          icon: "fa-gem",
          description: "Velvet rope, a list, and a bouncer who knows everyone.",
          criteria: {
            minStyleScore: 600,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [
              "bagLadyChic",
              "gangColors",
              "nomadLeathers"
            ],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "banned",
            concealedWeaponsPolicy: "tolerated",
            minTier: 4,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: "on-trend",
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: 5,
            minWS: 5,
            formality: 3,
            notes: "Look like money or know someone. Grooming and taste are checked at the rope."
          }
        },
        "generic_underground_rave": {
          name: "Underground Rave",
          icon: "fa-headphones",
          description: "A warehouse, a sound system, an address that changes weekly.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: 1500,
            requiredStyles: [],
            bannedStyles: [
              "businesswear"
            ],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "preferred",
            visibleWeaponsPolicy: "tolerated",
            concealedWeaponsPolicy: "allowed",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: null,
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 1,
            notes: "Suits read as cops or corps. Chrome and colour fit right in."
          }
        },
        "generic_fixer_bar": {
          name: "Fixer Bar",
          icon: "fa-glass-whiskey",
          description: "Where deals get made in the back booth.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "tolerated",
            concealedWeaponsPolicy: "allowed",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: null,
            minCool: 4,
            minRep: 2,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 2,
            notes: "Nobody cares what you wear; they care who you are. Bring some rep and keep your cool."
          }
        },
        "generic_gang_hangout": {
          name: "Gang Hangout",
          icon: "fa-skull",
          description: "A gang's bar or corner: members and friends only.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: 1500,
            requiredStyles: [],
            bannedStyles: [
              "businesswear",
              "highFashion"
            ],
            factionCheck: null,
            hostileFactions: [
              "ncpd",
              "max_tac"
            ],
            visibleChromePolicy: "preferred",
            visibleWeaponsPolicy: "tolerated",
            concealedWeaponsPolicy: "allowed",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: null,
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 2,
            notes: "Set the gang with Faction check to make outsiders stand out. Anything that reads as law is trouble."
          }
        },
        "generic_corp_lobby": {
          name: "Corporate Lobby",
          icon: "fa-building",
          description: "Marble, glass and a security desk.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [
              "bagLadyChic",
              "gangColors"
            ],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "banned",
            concealedWeaponsPolicy: "tolerated",
            minTier: 3,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: "corporate",
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 3,
            notes: "Look like you have an appointment. Visible weapons bring security to the desk."
          }
        },
        "generic_upscale_hotel": {
          name: "Upscale Hotel",
          icon: "fa-hotel",
          description: "A doorman, a quiet lobby and a bar with a view.",
          criteria: {
            minStyleScore: 400,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [
              "bagLadyChic",
              "gangColors"
            ],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "banned",
            concealedWeaponsPolicy: "tolerated",
            minTier: 4,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: "smart casual",
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: 4,
            minWS: null,
            formality: 3,
            notes: "The doorman decides in a glance. Rough edges get asked which guest they're visiting."
          }
        },
        "generic_capsule_hotel": {
          name: "Capsule Hotel",
          icon: "fa-bed",
          description: "Stacked pods by the hour.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "tolerated",
            concealedWeaponsPolicy: "allowed",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: null,
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 1,
            notes: "Pay and you're in. Nobody looks twice."
          }
        },
        "generic_gallery": {
          name: "Gallery Opening",
          icon: "fa-palette",
          description: "Wine, art and people who talk about it.",
          criteria: {
            minStyleScore: 400,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [
              "bagLadyChic"
            ],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "banned",
            concealedWeaponsPolicy: "allowed",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: null,
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: 4,
            formality: 3,
            notes: "Taste is the ticket. Wardrobe & Style shows; visible weapons don't."
          }
        },
        "generic_corp_gala": {
          name: "Corporate Gala",
          icon: "fa-glass-cheers",
          description: "Black tie, a charity, and every exec in the district.",
          criteria: {
            minStyleScore: 800,
            maxStyleScore: null,
            requiredStyles: [
              "highFashion"
            ],
            bannedStyles: [
              "bagLadyChic",
              "gangColors",
              "nomadLeathers",
              "urbanFlash"
            ],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "banned",
            visibleWeaponsPolicy: "banned",
            concealedWeaponsPolicy: "tolerated",
            minTier: 5,
            maxVisibleChrome: 0,
            minVisibleChrome: null,
            dressCode: "black tie",
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: 6,
            minWS: 5,
            formality: 4,
            notes: "High fashion only, no visible chrome or weapons, grooming checked at the door."
          }
        },
        "generic_ripperdoc": {
          name: "Ripperdoc Clinic",
          icon: "fa-clinic-medical",
          description: "A chair, a lamp and a doc who doesn't ask questions.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "preferred",
            visibleWeaponsPolicy: "tolerated",
            concealedWeaponsPolicy: "allowed",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: null,
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 1,
            notes: "Chrome is business here. The doc cares about your eddies, not your outfit."
          }
        },
        "generic_braindance_parlour": {
          name: "Braindance Parlour",
          icon: "fa-vr-cardboard",
          description: "Rented booths and a menu of other people's lives.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "tolerated",
            concealedWeaponsPolicy: "allowed",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: null,
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 1,
            notes: "Nobody's watching you; they're watching someone else."
          }
        },
        "generic_gym": {
          name: "Gym or Dojo",
          icon: "fa-dumbbell",
          description: "Mats, weights and regulars who notice newcomers.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "tolerated",
            concealedWeaponsPolicy: "allowed",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: "athletic",
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 1,
            notes: "Dress to train. Street clothes get you a look; a suit gets you a laugh."
          }
        },
        "generic_church": {
          name: "Church or Temple",
          icon: "fa-church",
          description: "A place of worship that still opens its doors.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "banned",
            concealedWeaponsPolicy: "tolerated",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: "modest",
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 2,
            notes: "Everyone's welcome. Leave the guns out of sight."
          }
        },
        "generic_ncpd_precinct": {
          name: "NCPD Precinct",
          icon: "fa-user-shield",
          description: "Front desk, metal detectors, a long wait.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "banned",
            concealedWeaponsPolicy: "banned",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: null,
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 2,
            notes: "Weapons are checked at the door. Anything that reads as a gang gets a second look."
          }
        },
        "generic_checkpoint": {
          name: "Checkpoint",
          icon: "fa-road-barrier",
          description: "A corp, gang or police checkpoint between zones.",
          criteria: {
            minStyleScore: null,
            maxStyleScore: null,
            requiredStyles: [],
            bannedStyles: [],
            factionCheck: null,
            hostileFactions: [],
            visibleChromePolicy: "tolerated",
            visibleWeaponsPolicy: "banned",
            concealedWeaponsPolicy: "tolerated",
            minTier: null,
            maxVisibleChrome: null,
            minVisibleChrome: null,
            dressCode: null,
            minCool: null,
            minRep: null,
            maxRep: null,
            minGrooming: null,
            minWS: null,
            formality: 2,
            notes: "Set Faction check to whoever runs it. They want papers, a reason, and no visible hardware."
          }
        }
      }
    };

export default SCENE_GATES;
