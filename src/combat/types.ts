import type { SkillCheckResult } from '../core/dice';
import type { AbilityId, Look } from '../core/state';

export type Side = 'player' | 'enemy';

export interface UnitSpec {
  id: string;
  name: string;
  side: Side;
  x: number;
  y: number;
  maxHp: number;
  /** Starting HP if not full (the player's HP carries over between battles). */
  hp?: number;
  /** Armour class: what risky (gamble) attack spells have to beat. */
  ac: number;
  /** Tiles of movement per turn, spent across the turn. */
  move: number;
  /** Kept for content and descriptions; strikes no longer roll. */
  attackBonus: number;
  /** Dice notation for the basic strike, e.g. "1d8+2". Damage is the average, no roll. */
  damage: string;
  /** Basic strike reach in tiles (1 = melee). */
  range: number;
  spells?: string[];
  /** Bonus to the d20 for risky attack spells. */
  spellAttack?: number;
  /** DC enemies must beat when resisting this unit's risky save spells. */
  saveDc?: number;
  /** Ability modifiers used when this unit resists a risky spell. */
  saves?: Partial<Record<AbilityId, number>>;
  /** Maximum willpower; spend it to empower spells. */
  willpower?: number;
  /** Flat bonuses from boons. enemyAttack lowers damage this unit takes from enemy strikes. */
  mods?: { damage?: number; range?: number; cooldown?: number; enemyAttack?: number };
  /** Damage multiplier per spell id, e.g. Inferi fear fire: { incendio: 2 }. */
  weakTo?: Record<string, number>;
  /** Only these spells really hurt; anything else does half damage (Dementors). */
  onlyHurtBy?: string[];
  /** Hurts every enemy within `range` at the start of that enemy's turn. */
  aura?: { damage: number; range: number };
  /** Full-body look; creatures without one use `icon`. */
  look?: Look;
  icon?: string;
  /** Sprite size multiplier (half-giants are big, house-elves small). */
  size?: number;
  /** Summoned creatures vanish after this many of their own turns. */
  lifetime?: number;
  /** Who summoned it. */
  summoner?: string;
  /** Act-two foes: go for the weakest and the leader, and play their shields. */
  cunning?: boolean;
  /** The named villain an encounter is about: Avada Kedavra only halves it. */
  boss?: boolean;
  /** Bosses with a second phase: at half health they shake everything off, rage and call for help. */
  phaseAdds?: UnitSpec[];
}

/** Turns left on each condition (shield: hit points left; reflecting: charges). */
export interface Statuses {
  /** Loses the next turn; the first hit wakes it and deals 3 more. */
  stunned?: number;
  /** Turned to stone: loses turns, but takes half damage. */
  petrified?: number;
  /** Wand on the ground: cannot cast; strikes become a weak punch. Turns until the wand flies back. */
  disarmed?: number;
  /** Cannot cast, can still strike. */
  silenced?: number;
  /** Move at most 1 tile and no bonus action. */
  slowed?: number;
  /** Tied or frozen in place: cannot move. */
  bound?: number;
  /** Cannot take an action (can still move and use a bonus action). */
  frightened?: number;
  /** Every reach drops to 1 tile. */
  blinded?: number;
  /** Takes 2 more damage from everything. */
  sundered?: number;
  /** Forced to stumble two tiles at the start of the turn and loses its own movement. */
  dancing?: number;
  burning?: number;
  bleeding?: number;
  /** Cannot be targeted by enemies; ends early when the unit acts. */
  hidden?: number;
  /** Turns the next enemy spell back on its caster. */
  reflecting?: number;
  /** Padfoot: bites hard and runs fast, but cannot cast. */
  animagus?: number;
  /** Just shook off a stun, disarm or petrification: immune to them for a while. */
  steadfast?: number;
  /** Temporary hit points that absorb damage first. */
  shield?: number;
  /** Muddled: each strike or spell has a 50% chance to fizzle. */
  confused?: number;
  /** Felix Felicis: the next risky roll goes this unit's way. */
  lucky?: number;
  /** A boss in its second phase: hits 3 harder. */
  enraged?: number;
  /** Glacius: cannot move; the next hit shatters the ice for 4 more. Fire thaws it. */
  frozen?: number;
  /** Knocked flat: 2 less movement next turn. */
  prone?: number;
  /** Levicorpus: dangling by the ankle, cannot move or strike. */
  hoisted?: number;
  /** Cruciatus: 3 damage a turn and no bonus action. */
  agony?: number;
  /** Sectumsempra: bleeds 3 a turn until Vulnera Sanentur closes it. */
  cursed?: number;
  /** A Patronus nearby: no fear, no despair auras. */
  warded?: number;
  /** Bat-Bogey bats: 1 damage a turn. */
  bats?: number;
  /** Dolohov's Curse: maximum health lowered by this much for the battle. */
  sapped?: number;
  /** Herbivicus roots: cannot move; casting tightens them; fire or light frees. */
  rooted?: number;
  /** Incarcerous ropes: cannot move or strike; may struggle free each turn. */
  roped?: number;
  /** Imperius: this turn the unit fights for the other side. */
  imperius?: number;
  /** Fireworks in the face: no bonus action. */
  dazzled?: number;
}

export type StatusId = keyof Statuses;

export interface Unit extends UnitSpec {
  hp: number;
  /** Willpower left to spend. */
  wp: number;
  /** Movement left this turn. */
  moveLeft: number;
  /** The action has been used this turn. */
  acted: boolean;
  /** The bonus action has been used this turn. */
  bonusUsed: boolean;
  /** A boss already went into its second phase. */
  phased?: boolean;
  /** Initiative roll plus modifiers, for the turn-order strip. */
  initiative: number;
  /** Unique sort key for the turn order (higher acts first). */
  init: number;
  cooldowns: Record<string, number>;
  statuses: Statuses;
}

/** A wand knocked out of someone's hand, lying on a tile. */
export interface DroppedWand {
  owner: string;
  x: number;
  y: number;
}

export interface BattleState {
  width: number;
  height: number;
  blocked: [number, number][];
  units: Unit[];
  wands: DroppedWand[];
  activeId: string;
  round: number;
  result: 'won' | 'lost' | null;
  /** Things that happened automatically at turn start, for the UI. */
  log: TurnEvent[];
  /** Counter for summoned unit ids. */
  spawned: number;
  /** The party's shared consumables, by item id. */
  items: Record<string, number>;
  /** Foes still on their way: they Apparate when this round begins. */
  reinforcements: { round: number; units: UnitSpec[] }[];
  /** Act two: the Dark Mark burns the party for this much at the start of every round. */
  hazard?: number;
  /** Act two: Dementor gloom, the party regains willpower only every other round. */
  gloom?: boolean;
  /** Unforgivable Curses the party has cast this battle. */
  dishonour?: number;
  /** Big units hit by one Stunner this round: unit id -> round. A second Stunner the same round drops them. */
  dazed?: Record<string, number>;
}

export type TurnEvent =
  | { type: 'burn' | 'bleed'; unitId: string; damage: number; downed: boolean }
  | { type: 'aura'; unitId: string; sourceId: string; damage: number; downed: boolean }
  | { type: 'stunned'; unitId: string }
  | { type: 'wandBack'; unitId: string }
  | { type: 'dance'; unitId: string; path: [number, number][] }
  | { type: 'vanish'; unitId: string }
  | { type: 'arrive'; unitId: string }
  | { type: 'hazard'; unitId: string; damage: number; downed: boolean }
  | { type: 'phase'; unitId: string; summoned: string[] }
  | { type: 'agony' | 'bats' | 'cursed'; unitId: string; damage: number; downed: boolean }
  | { type: 'freed'; unitId: string }
  | { type: 'bump'; unitId: string; otherId: string };

/** Why a hit did more (or less) damage than usual, for popups. */
export type Bonus =
  | 'empowered'
  | 'exposed'
  | 'flank'
  | 'weak'
  | 'resisted'
  | 'collision'
  | 'steadfast'
  | 'stone'
  | 'sundered'
  | 'rubble'
  | 'pierce'
  | 'reflected'
  | 'fumbled'
  | 'lucky'
  | 'enraged'
  | 'shatter'
  | 'ambush'
  | 'unforgivable'
  | 'killed';

export interface AttackOutcome {
  attackerId: string;
  targetId: string;
  damage: number;
  bonuses: Bonus[];
  downed: boolean;
  /** Disarmed units punch instead of using their wand. */
  punch: boolean;
  /** Confused: the strike went nowhere. */
  fumbled?: boolean;
  /** ...or into whoever stood next to the attacker. */
  stray?: { unitId: string; damage: number; downed: boolean };
}

/** What happened to one unit hit by a spell (area spells hit several). */
export interface Hit {
  unitId: string;
  damage: number;
  healed: number;
  shield: number;
  statuses: StatusId[];
  /** Where it was pushed or pulled to. */
  movedTo?: [number, number];
  /** A unit it was pushed into (both take collision damage). */
  collidedWith?: string;
  /** Its wand flew to this tile. */
  wandTo?: [number, number];
  revived?: boolean;
  /** Reducto broke this rock. */
  shattered?: [number, number];
  /** Oppugno: foes next to the target the birds also pecked. */
  splashed?: string[];
  /** Units thrown aside by the blast, with where they landed. */
  thrown?: { unitId: string; to: [number, number] }[];
  bonuses: Bonus[];
  downed: boolean;
}

export interface CastOutcome {
  casterId: string;
  targetId: string;
  spellId: string;
  /** Risky spells only: the d20 the caster (attack) or the target (save) rolled. */
  check?: SkillCheckResult;
  gamble: boolean;
  landed: boolean;
  /** Protego turned it back: `hits` are on the caster. */
  reflected: boolean;
  hits: Hit[];
  /** A summoned creature that appeared. */
  summoned?: string;
  /** Confused: the spell fizzled before it left the wand. */
  fumbled?: boolean;
  /** A fizzled spell or a missed Confringo that struck someone else instead. */
  stray?: { unitId: string; damage: number; downed: boolean };
  empower: number;
  // Totals over every hit, for older callers and quick checks.
  damage: number;
  healed: number;
  shield: number;
  downed: boolean;
}
