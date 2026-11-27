# Roguelike Pivot: Design

**Status:** approved direction from the user (2026-11-27). This replaces the fixed-chapter structure in `docs/ARCHITECTURE.md` §4.5 and §4.8.

## Intent

The user wants a run-based game, close to Slay the Spire, instead of one fixed story:
- Every run is different. You walk a branching map; events, battles and rewards are random, seeded per run.
- Spells are learned during a run and are lost when it ends. Every character type progresses differently.
- The player builds their own character with an avatar maker, and every character has a look.
- Art comes from real images, not drawn by code. Turkish is a full story language.
- Harry Potter data comes from public APIs. hp-api.onrender.com is suspended, so we use PotterDB.

**Anti-goals:**
- Runs that feel the same.
- Spells that are only renamed basic attacks.
- Using film stills or actor photos.

## Approaches considered

1. **Events as Ink knots (chosen).** The Ink pipeline we already have, with dice checks, choices, battle pauses and save/load, becomes the event engine. Each event is one knot. `content/story/{en,tr}/events.ink` hold the two languages, and `content/events.json` is the pool manifest (id, knot, which races, floor range, weight). Translating means translating a file.
2. Events as JSON with per-locale strings. This is easy to randomise but repeats work Ink already does, such as branching, conditions and text.
3. A card-battler like Slay the Spire. Rejected: the user asked for Banner Saga style battles earlier, so the grid tactics stay.

## Run loop

`Title → Character creator → Map → (Battle | Event | Rest | Shop | Treasure | Elite | Boss) → reward → Map … → Boss → Run summary → Title`

- **Map:** 12 rows × 7 columns, with 6 random paths drawn like Slay the Spire's map from the run seed.
  - Row 0 is always a battle and row 11 is the boss.
  - Rest sites only appear on rows 5 and above, elites on rows 4 and above.
  - The row before the boss is always a rest site.
- **Run state** (`GameState` v2):
  - character (race, name, abilities, avatar), hp/maxHp, galleons, known spells, boons, companions, flags
  - the map and the player's position on it
  - RNG state and run status
  - saved after every node
- **Death** ends the run and shows a summary. Run-to-run unlocks are future work.

## Characters

All six races are playable. Each one has:
- different ability scores and skill proficiencies
- a starting spell
- its own **spell pool**, which decides what it can learn
- an innate trait
- its own opening event

This is what gives each character a different progression.

## Spells

- `content/spells.json` holds about 18 game spells. Each one points to a PotterDB entry (`content/data/potterdb-spells.json`, a 345-spell snapshot made by `scripts/fetch-potterdb-spells.mjs`) for its name, incantation and flavour text.
- Mechanics are ours. Each spell has:
  - a kind: attack roll vs AC, a save vs DC, a heal or a ward
  - range, damage dice, cooldown
  - a status effect: stunned, disarmed, slowed, burning, shielded, or pushed back
- **Learning spells:** after a battle you choose 1 of 3 spells from your pool, or skip. Rest sites, events and shops also teach spells.

## Art

- **Backgrounds:** public-domain romantic paintings from Wikimedia Commons, in `public/assets/art`: Cole, Bierstadt, Friedrich and Böcklin.
- **Icons:** game-icons.net (CC BY 3.0).
- **Avatars:** DiceBear "Adventurer" (CC BY 4.0, by Lisa Wischofsky). Skin palettes depend on race, for example green tones for goblins. Enemies and companions get avatars generated from a seed.
- All credits live in `public/assets/CREDITS.md`, and the title screen has a credits line.

## Calls I made (tell me if you want them changed)

- Only Act 1 (12 floors plus a boss) for now.
- No card deck. Spells are actions in grid battles, limited by cooldowns.
- Galleons are the only currency. Supplies, morale and renown from the Banner Saga plan are dropped until a caravan layer comes back.
