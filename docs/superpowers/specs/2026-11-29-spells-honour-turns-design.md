# Book-true spells, honour, initiative and event fights

## Why

The user found that spells still feel alike and that some are too strong. Of the 55 spells, 28 are "some damage plus one status", in six repeating groups. Avada Kedavra, Crucio, Levicorpus and Stupefy are clearly over budget. The user also wants:

- Avada Kedavra stays the strongest spell. Taking it costs honour, and low honour makes recruiting much harder.
- The Daily Prophet tip line goes. Players should work out a story's meaning themselves.
- Some failed event checks start a fight instead of costing HP. These fights give no rewards.
- Every enemy gets a turn. Today the sides alternate one unit at a time, so one hero against four foes acts four times for each enemy turn.
- All 55 spells stay, and each spell is reviewed against the books.

## Goals, non-goals and anti-goals

- **Goals:**
  - Each spell does something no other spell does, taken from how it works in the books.
  - Spells are balanced against a power budget, checked by simulation.
- **Non-goals:**
  - New spells.
  - New art. Existing icons are reused.
- **Anti-goals:**
  - Uniqueness through bigger numbers alone.
  - Rules so fiddly that the tooltip can't explain them in one line.

## Approaches

1. **Pure retune.** Change only dice, cooldowns and turns. This is cheap, but the spells still feel alike, which is half of the complaint.
2. **A distinct rule per spell, plus a budget** (chosen). About 16 small engine additions, listed below, and every spell gets one book rule. The budget and the simulation keep the power even.
3. **Cut to about 40 spells.** The user rejected this and wants all 55 kept.

## 1. Turn order: initiative

- When a battle starts, every unit rolls d20 + DEX modifier. Enemies use `saves.dex` or 0. Ties go to the player side.
- A round goes through every living unit once, in initiative order. Summons and reinforcements join the order when they arrive.
- Act-two ambushes (`enemyFirst`) give enemies +5 initiative instead of a free first turn.
- The battle header shows the next 6 units in order as small portraits.
- This makes fights much harder. Enemy counts and HP are retuned by simulation so that act-1 pass rates stay close to today's (about 40–55% per race) and act 2 stays harder than act 1.

## 2. Honour

- `GameState.honour` starts at 10 and ranges from 0 to 10. Save version 5, with a migration that sets 10.
- **Losing honour:**
  - Learning Avada Kedavra costs 3. The pick shows a red warning before it is taken.
  - Each cast of an Unforgivable by the player costs 1.
- **Gaining honour:** a few merciful event choices give +1 through a new Ink external `honour(delta)`.
- Companions get `minHonour`. The Order and friends need a lot: Dobby and Hagrid 8, Lupin, Kingsley, Neville and Luna 7, Sirius, Tonks, Moody, Ginny, the twins, Bill and Fleur 6, Firenze 5.
- `recruit()` fails when honour is below `minHonour`. The event then shows a refusal line, for example "Lupin: I won't fight beside someone who uses that curse." The ink falls through to the non-recruit branch.
- After a battle, a companion whose `minHonour` is 3 or more above the current honour leaves the party with a farewell line. *(My call; the user can turn it off.)*
- Honour is shown in the inventory and the run HUD.
- Avada Kedavra is learnable from Bellatrix (`teaches`) and from the Borgin event. It is never a random reward.

## 3. Daily Prophet

- Remove the red tip line (`prophetTip`) from `ui/kit/Prophet.ts`, together with its i18n keys.
- Stories keep their effects: hints, prices, galleons and the boss weakness. Nothing on screen says what a story did.

## 4. Failed checks can start a fight

- About 10 of the 30 `gain("hp", -n)` failure branches become a `# battle:<encounter>:<resume>` fight. These are the branches where someone is there to fight: guards, Snatchers, Death Eaters, spiders, a troll, Dementors. Falls, curses and accidents keep the HP loss.
- Event battles already skip `finishBattle`, so they give no gold, XP, spells or boons. That stays.
- Winning resumes the story at the branch's after-fight line. Losing leaves the player at 1 HP, as other event battles already do. Some losses also cost Galleons or max HP.

## 5. Engine additions

1. **Stunned wakes on damage.** The waking hit still gets the +50% bonus, so the player chooses between waiting and hitting.
2. **Large targets resist a lone Stunner.** A size ≥ 1.3 or boss target needs two Stunners in the same round. The first only slows it.
3. **Collision damage only for spells with `slam`.** Today every push causes it.
4. **`unforgivable` flag.** Protego can't reflect these spells, shields don't absorb them, and casting one costs honour.
5. **`oncePerBattle` flag.**
6. **New statuses:**
   - `frozen`: can't move. The next hit gets +4 and ends it. Fire thaws it.
   - `prone`: next turn's movement drops by 2.
   - `hoisted`: can't move or strike.
   - `agony`: 3 damage per turn and no bonus action.
   - `cursedWound`: bleeding that only Vulnera Sanentur ends.
   - `warded`: immune to fear and auras.
   - `bats`: 1 damage per turn.
   - `sapped`: max HP lowered by n.
7. **`any` target** for spells that work on allies and enemies (Diffindo, Finite).
8. **Line area** for Ventus: everyone in a straight line up to 4 tiles from the caster.
9. **Terrain break** for Reducto: a rock next to the target becomes a free tile and the debris deals 2.
10. **Ricochet** for Confringo: a miss hits a random unit within 2 tiles of the caster.
11. **Imperius control:** the target's next turn is played by the caster's side.
12. **Struggle:** a bound unit with `escape` rolls STR each turn to break free.

## 6. The 55 spells

`dmg` is the average used by the engine. **R** = risky (d20 roll). **B** = bonus action. CD = cooldown.

| Spell | In the books | New rule | Numbers |
|---|---|---|---|
| Stupefy | Red jet that knocks out; several are needed to fell a giant | No damage. Stunned 1 turn. Large foes need two Stunners in a round. | CD 3 |
| Expelliarmus | Harry's signature: the wand flies away | Current wand-on-the-ground rule. Disarm chance rises from 40% to 70% if the target is stunned, bound or hoisted. | 1d4, CD 2 |
| Protego | Bounces jinxes back; useless against Unforgivables | B. Reflect only (no shield points). Unforgivables pass through. | CD 3 |
| Episkey | Mends small hurts (Harry's nose) | B. Heals 4, but never above half max HP. Stops normal bleeding, not a Sectumsempra wound. | CD 2 |
| Impedimenta | Stops an attacker in its tracks; works on beasts | Slowed 2 turns. Ends any movement the target has left this round. | 1d4, CD 3 |
| Incendio | Fire; Inferi and spiders fear it | Burning 3 turns. Thaws frozen and burns away roots. | 1d4, CD 3 |
| Petrificus Totalus | Full body-bind, stiff as a board | R (CON). Petrified 2 turns, takes half damage. | CD 4 |
| Confringo | Blasting Curse; ricocheted in Godric's Hollow | R. Area 1, hits friends too. A miss ricochets. | 2d6, CD 4 |
| Glacius | Freezing Charm | Frozen 2 turns. The next hit shatters it for +4. | 1d4, CD 3 |
| Depulso | Banishing Charm | Push 3 with `slam`: 3 damage to it and to whatever it hits. | 1d4, CD 3 |
| Diffindo | Severing Charm | `any`. On a foe: sundered 2. On an ally: cuts ropes and roots. | 1d6, CD 3 |
| Reducto | Blew apart the Hall of Prophecy | R. Pierces shields. Breaks a rock next to the target (debris 2). | 2d6, CD 4 |
| Serpensortia | Draco's snake at the Duelling Club | Snake for 3 turns. Its bite bleeds 1. | CD 5 |
| Aguamenti | Put out Hagrid's hut | Area 1 around an ally: puts out burning and heals 2 each. | CD 3 |
| Herbivicus | Neville's plants, Devil's Snare | Roots hold everyone within 1 for 2 turns. Casting while held adds a turn. Fire or light frees them. | CD 4 |
| Expecto Patronum | The only defence against Dementors; harms no one else | Against Dementors: 3d6 and they flee 3 tiles. Against others: no damage. Allies within 2 of the caster are warded for 2 turns. | CD 4 |
| Incarcerous | Ropes that bind | R (STR). Bound 3 turns and can't strike. Rolls each turn to struggle free. Diffindo frees an ally. | 1d4, CD 3 |
| Everte Statum | Draco sends Harry spinning | Push 2. Lands prone. | 1d4, CD 3 |
| Vulnera Sanentur | Snape heals Draco's Sectumsempra | Heals 2d6+2. The only cure for a Sectumsempra wound. | CD 4 |
| Arania Exumai | Harry blasts the acromantula | Against spiders: triple damage, push 2 and frightened 1. Against others: push 1. | 1d4, CD 3 |
| Lumos Maxima | A ball of light; light frees from Devil's Snare | Reveals every hidden unit in range and frees roots. The target is blinded 1. | CD 3 |
| Accio | Harry summons his Firebolt | B. Pulls the target 2 tiles, or snatches a dropped wand so the owner can't fetch it. | CD 3 |
| Finite Incantatem | Lupin ends the dancing jinx | B, `any`. On an ally: removes every jinx. On a foe: strips shields, reflect, hidden and steadfast. | CD 3 |
| Rennervate | Wakes the Stunned | Revives a fallen ally with 6 HP, or wakes a stunned or petrified ally at once. | CD 5 |
| Wingardium Leviosa | Ron drops the troll's own club on it | +5 next to a rock or the edge. Double that against large foes. | 1d4, CD 3 |
| Silencio | Hermione silences a Death Eater | R (WIS). Silenced 2 turns. | CD 4 |
| Tarantallegra | Draco makes Harry dance | Dancing 2 turns. A dancer who stumbles into someone knocks both down (prone). | 1d4, CD 3 |
| Crucio *(enemy)* | Torture held by the caster | Unforgivable. Agony 3 turns. No stun. | 1d6, CD 5 |
| Dolohov's Curse | Hermione hurt inside for weeks | R. Sapped 4: max HP −4 for the battle. On the player side it lasts until the next rest. | 1d6, CD 4 |
| Padfoot | Sirius as a dog, unseen by Dementors | B. Current rules, plus warded while in dog form. | CD 5 |
| Metamorphmagus | Tonks changes her face | B. Hidden 2. The first attack out of hiding counts as a flank. | CD 5 |
| Riddikulus | Only for boggarts and fear | Against fear creatures: 2d6 and frightened 2. Against others: frightened 1. Allies within 1 lose frightened. | CD 3 |
| Sectumsempra | "For enemies": cuts that won't close | R. Cursed wound: bleeds 3 per turn until Vulnera Sanentur. | 2d4, CD 4 |
| Levicorpus | Hoisted by the ankle | R (DEX). Hoisted 1 turn. 40% chance to drop the wand. No stun. | CD 4 |
| Bat-Bogey Hex | Ginny's bats | Bats 3 turns (1 per turn). Blinded 1. | 1d4, CD 3 |
| Whiz-bangs | The twins' fireworks in Umbridge's office | Area 1: burning 2. Foes hit lose their next bonus action. | 1d4, CD 4 |
| Protego Maxima | Kingsley's great shield | Shield 5 on every ally within 2. | CD 5 |
| Constant Vigilance | Moody | B. Unchanged. | CD 4 |
| Elf Magic | Dobby throws Lucius, no wand needed | B. Push 2. Works while disarmed or silenced. | 1d4, CD 2 |
| Pink Umbrella | Hagrid gives Dudley a pig's tail | Frightened 1 and slowed 2. | 1d6, range 2, CD 3 |
| Confundo | Hermione confunds McLaggen | Confused 2. A fizzled strike or spell hits a random unit next to it. | CD 3 |
| Obscuro | Hermione blindfolds Phineas | B. Blinded 2 on one target. | CD 4 |
| Langlock | Snape's tongue-gluing jinx | B. Silenced 1. | CD 4 |
| Oppugno | Hermione's birds at Ron | The flock pecks the target and every foe next to it (1 each). | 1d4, CD 3 |
| Bombarda | Blasts doors open, no roll | Sure hit, area 1, friends too. | 1d6, CD 4 |
| Expulso | A violent blast | R. Everyone within 1 of the target is thrown 1 tile away from it. | 1d8, CD 4 |
| Ferula | Lupin splints Ron's leg | Heals 1d6+1 with a 3 shield. Ends slowed and prone. | CD 3 |
| Locomotor Mortis | Neville's locked legs | B. Bound 1 turn. | CD 3 |
| Cave Inimicum | The tent's protective charms | Everyone within 1 is hidden and gets a 2 shield for 2 turns. Moving breaks it. | CD 5 |
| Fumos | Smokescreen | Area 1: blinded 2. | CD 4 |
| Ventus | A gale | Line of 4 from the caster: everyone is pushed 1 and fire goes out. | 1d4, CD 3 |
| Brackium Emendo | Lockhart's bone spell | Unchanged: big heal with a 30% chance to vanish the bones. | CD 3 |
| Obliviate | Memory Charm | R (WIS). Every spell goes on cooldown 2, and its intent is cleared. | CD 5 |
| Imperio *(enemy)* | Total control | Unforgivable, R (WIS). The target's next turn is played by the caster's side. | CD 6 |
| Avada Kedavra | No counter; certain death | Unforgivable, R (vs AC), once per battle. Kills any non-boss; a boss loses half its max HP. Costs honour. | — |

## 7. Balance check

- `tests/sim` gains a per-spell report: casts, average value per cast (damage plus status value, using the AI's `STATUS_VALUE`) and win rate when known.
- Any learnable spell more than 40% above or below the median value per cast is retuned.
- Overall pass and win rates are checked after initiative lands.

## Left to the builder

- Exact tooltip wording, which follows the table.
- Which 10 failure branches become fights, under the rule in §4.
- Which merciful choices give +1 honour.
- How the turn-order strip looks.

## Decisions made while building

- **Failed-check fights:** six were converted, not ten: Snatcher camp, Aragog's hollow, the Dementor moor, the Inquisitorial Squad, the Knockturn peddler and the Gringotts collector. These were the only failure branches with someone there to fight. Three new event encounters were added: `inquisitorial_squad`, `knockturn_peddler` and `gringotts_collector`.
- **Honour:**
  - Three choices give +1 honour: freeing the Snatchers' prisoner, holding the car on Brockdale Bridge and burning Borgin's book.
  - Reading Borgin's book teaches Avada Kedavra.
- **Impedimenta:** the "ends movement this round" rule meant nothing under initiative order. The spell instead slows for 3 turns, the longest slow in the game.
- **Ventus:** it now does no damage. It is a pure line push that also puts out fire. In the simulation, damage on every unit in the line made it the most-used spell.
- **Bombarda and Wingardium:** Bombarda drops to 1d4. Wingardium's rubble bonus drops from 5 to 3, doubled against big targets.
- **Dolohov's Curse:** the max-HP loss lasts for the battle only, including for the party.
- **Serpensortia's snake** keeps its plain bite.
- **Patronus and Riddikulus:** both got `damageWhen`, so they only hurt Dementors and creatures of fear respectively.
