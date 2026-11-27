# Distinct spells, canon companions, earned spells

Approved in chat on 2026-11-27.

## Why
Spells felt alike (four statuses shared by 23 spells), companions were weak and
generic, recruiting and learning spells was too easy, and the party was capped at 2.

## Goals
- Every spell has its own rule, set in data (`content/spells.json` `effects`) and
  run by one effect module (`src/combat/effects.ts`), not by special cases in the
  turn engine.
- Baldur's Gate-style turns: an action, a bonus action and a pool of movement
  that can be split before and after acting. Turns end when the side says so.
- Expelliarmus always hurts; 40% of the time the wand flies 2 tiles away. A
  disarmed unit cannot cast until it walks onto the wand or the wand comes back
  after 2 of its turns.
- Canon companions with their own spells (Sirius as Padfoot, Tonks changing her
  face, Lupin's Patronus, Ginny's Bat-Bogey Hex, the twins' Whiz-bangs...). Party
  cap 3, 11 companions.
- Spells tied to a character (`signature`) are only learned by meeting that
  character, in their event or by beating them. Ordinary battles no longer hand
  out spells; elites, rests and shops still do.
- Recruiting needs a check, a cost or a fight.

## Non-goals
- No new art pipeline; summons and wands reuse icons.
- No reactions/opportunity attacks yet.

## Structure
- `src/combat/types.ts`: unit, statuses, battle state, outcomes.
- `src/combat/effects.ts`: one handler per effect type.
- `src/combat/battle.ts`: turn order, movement, strikes, casting.
- `src/combat/ai.ts`: move, action, bonus action, then end turn.

## Effects
status (with chance), disarm, push, pull, area, cleanse, revive, summon, reflect,
pierce, rubble, transform, hide. New statuses: petrified, bound, bleeding,
blinded, silenced, frightened, sundered, dancing, hidden, reflecting, animagus.
