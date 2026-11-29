export type { House, Look } from './look';
/** Bump when the shape of GameState changes, and add a migration in save.ts. */
export const SAVE_VERSION = 5;
/** Honour a run starts with, and the most it can hold. */
export const HONOUR_MAX = 10;

/** The run is two acts: spring 1996, then the 1996–97 school year. */
export const ACTS = 2;

export const RACE_IDS = [
  'human_wizard',
  'half_giant',
  'goblin',
  'house_elf',
  'centaur',
  'veela',
] as const;
export type RaceId = (typeof RACE_IDS)[number];

export const ABILITY_IDS = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export type AbilityId = (typeof ABILITY_IDS)[number];
export type Abilities = Record<AbilityId, number>;

import type { House, Look } from './look';

export interface Character {
  id: string;
  name: string;
  race: RaceId;
  level: number;
  abilities: Abilities;
  /** Skill ids the character adds their proficiency bonus to. */
  proficiencies: string[];
  /** Full-body look built in the character creator. */
  look: Look;
  /** Hogwarts house, for those who were sorted. */
  house?: House;
}

/** A companion who joined during this run. Everything else comes from content/companions/<id>.json. */
export interface Companion {
  id: string;
  hp: number;
  maxHp: number;
}

export type FlagValue = boolean | number | string;

export type NodeKind = 'battle' | 'elite' | 'event' | 'rest' | 'shop' | 'treasure' | 'boss';

export interface MapNode {
  row: number;
  col: number;
  kind: NodeKind;
  /** Columns on row + 1 this node connects to. */
  next: number[];
}

export interface RunMap {
  rows: number;
  cols: number;
  nodes: MapNode[];
}

export type RunStatus = 'active' | 'won' | 'dead';

/**
 * The step the player is in the middle of. Saved with the run so that
 * reloading resumes it instead of skipping or rerolling it.
 */
export type Pending =
  | { type: 'event'; eventId: string; origin?: boolean }
  | { type: 'battle'; encounterId: string; tier: 'battle' | 'elite' | 'boss' }
  | { type: 'reward'; tier: 'battle' | 'elite' | 'boss'; gold: number; spells: string[]; boon: string | null; fallen: string[]; left?: string[] }
  | { type: 'rest'; spells: string[] }
  | { type: 'shop'; spells: string[]; boon: string | null; items?: string[]; sold: string[] }
  | { type: 'treasure'; boon: string | null }
  /** Enough experience for a new level: pick an ability to raise. */
  | { type: 'levelup'; level: number };

/** Everything about the current run. A new run starts a new GameState. */
export interface GameState {
  version: number;
  seed: number;
  /** Current Rng state; restored on load so rerolling by reloading is impossible. */
  rngState: number;
  createdAt: number;
  player: Character;
  hp: number;
  maxHp: number;
  galleons: number;
  /** Spell ids known this run, in the order learned. */
  spells: string[];
  /** Boon ids (passive bonuses) held this run, including the race's innate one. */
  boons: string[];
  party: Companion[];
  /** Consumables carried, by item id. */
  items: Record<string, number>;
  /** Experience towards the next level. */
  xp: number;
  /** Which act of the run (1 or 2); each act has its own road and boss. */
  act: number;
  /** Encounter id of the boss waiting at the end of this act. */
  boss: string;
  /** 0 to 10. Dark magic costs honour, and good people will not follow a dishonoured wizard. */
  honour: number;
  flags: Record<string, FlagValue>;
  factions: Record<string, number>;
  map: RunMap;
  /** Node the player stands on; null before the first step. */
  position: { row: number; col: number } | null;
  status: RunStatus;
  /** Serialised Ink state while an event is in progress. */
  storyState?: string;
  /** Map nodes visited this run, in order (drawn as footsteps). */
  visited?: [number, number][];
  /** What the player is doing right now; absent means "choosing on the map". */
  pending?: Pending;
}

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function proficiencyBonus(level: number): number {
  return 2 + Math.floor((Math.max(1, level) - 1) / 4);
}

export const BASE_ABILITIES: Abilities = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };

export function isRaceId(value: unknown): value is RaceId {
  return typeof value === 'string' && (RACE_IDS as readonly string[]).includes(value);
}

export const DEFAULT_LOOK: Look = {
  body: 'male',
  skin: 'light',
  head: 'human_male',
  hair: { style: 'messy1', color: 'dark_brown' },
  outfit: { kind: 'frock', color: 'black' },
  legs: 'charcoal',
  feet: 'black',
};

export function createNewGame(opts: {
  name: string;
  race: RaceId;
  seed: number;
  now: number;
  map: RunMap;
  abilities?: Abilities;
  proficiencies?: string[];
  factions?: Record<string, number>;
  look?: Look;
  house?: House;
  maxHp?: number;
  galleons?: number;
  spells?: string[];
  boons?: string[];
  items?: Record<string, number>;
  boss?: string;
}): GameState {
  const name = opts.name.trim();
  if (!name) throw new Error('Character name must not be empty');
  if (!isRaceId(opts.race)) throw new Error(`Unknown race: ${String(opts.race)}`);
  const maxHp = opts.maxHp ?? 20;
  return {
    version: SAVE_VERSION,
    seed: opts.seed >>> 0,
    rngState: opts.seed >>> 0,
    createdAt: opts.now,
    player: {
      id: 'player',
      name,
      race: opts.race,
      level: 1,
      abilities: { ...(opts.abilities ?? BASE_ABILITIES) },
      proficiencies: [...(opts.proficiencies ?? [])],
      look: structuredClone(opts.look ?? DEFAULT_LOOK),
      ...(opts.house ? { house: opts.house } : {}),
    },
    hp: maxHp,
    maxHp,
    galleons: opts.galleons ?? 0,
    spells: [...(opts.spells ?? [])],
    boons: [...(opts.boons ?? [])],
    party: [],
    items: { ...(opts.items ?? {}) },
    xp: 0,
    honour: HONOUR_MAX,
    act: 1,
    boss: opts.boss ?? 'bellatrix',
    flags: {},
    factions: { ...(opts.factions ?? {}) },
    map: opts.map,
    position: null,
    status: 'active',
  };
}

export function changeGalleons(state: GameState, delta: number): GameState {
  return { ...state, galleons: Math.max(0, state.galleons + delta) };
}

/** Positive heals, negative hurts. Hitting 0 ends the run. */
export function changeHp(state: GameState, delta: number): GameState {
  const hp = Math.min(state.maxHp, Math.max(0, state.hp + delta));
  return { ...state, hp, status: hp === 0 ? 'dead' : state.status };
}

export function changeMaxHp(state: GameState, delta: number): GameState {
  const maxHp = Math.max(1, state.maxHp + delta);
  return { ...state, maxHp, hp: Math.min(maxHp, Math.max(1, state.hp + Math.max(0, delta))) };
}

/** Raise or lower one ability score (3 to 20). Constitution also moves max health. */
export function changeAbility(state: GameState, id: AbilityId, delta: number): GameState {
  const before = state.player.abilities[id];
  const after = Math.max(3, Math.min(20, before + delta));
  const player = { ...state.player, abilities: { ...state.player.abilities, [id]: after } };
  const next = { ...state, player };
  if (id !== 'con') return next;
  const hpDelta = (abilityModifier(after) - abilityModifier(before)) * 2;
  return hpDelta ? changeMaxHp(next, hpDelta) : next;
}
