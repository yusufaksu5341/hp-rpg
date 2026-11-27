/** Bump when the shape of GameState changes, and add a migration in save.ts. */
export const SAVE_VERSION = 1;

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

export interface Character {
  id: string;
  name: string;
  race: RaceId;
  level: number;
  abilities: Abilities;
  /** Skill ids the character adds their proficiency bonus to. */
  proficiencies: string[];
}

export interface Companion extends Character {
  /** 0..100; low loyalty can lead to leaving or betrayal. */
  loyalty: number;
  injuredDays: number;
}

export interface Resources {
  supplies: number;
  galleons: number;
  /** -10..10, feeds combat bonuses and penalties. */
  morale: number;
  renown: number;
}
export type ResourceKey = keyof Resources;

export type FlagValue = boolean | number | string;

export interface GameState {
  version: number;
  seed: number;
  /** Current Rng state; restored on load so rerolling by reloading is impossible. */
  rngState: number;
  player: Character;
  party: Companion[];
  resources: Resources;
  flags: Record<string, FlagValue>;
  /** Standing with each faction, e.g. { ministry: 10 }. */
  factions: Record<string, number>;
  chapter: string;
  createdAt: number;
  /** Serialised Ink state for the current chapter, if one is in progress. */
  storyState?: string;
}

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function proficiencyBonus(level: number): number {
  return 2 + Math.floor((Math.max(1, level) - 1) / 4);
}

export const BASE_ABILITIES: Abilities = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };

const STARTING_RESOURCES: Resources = { supplies: 20, galleons: 10, morale: 0, renown: 0 };

export function isRaceId(value: unknown): value is RaceId {
  return typeof value === 'string' && (RACE_IDS as readonly string[]).includes(value);
}

export function createNewGame(opts: {
  name: string;
  race: RaceId;
  seed: number;
  now: number;
  abilities?: Abilities;
  proficiencies?: string[];
  factions?: Record<string, number>;
}): GameState {
  const name = opts.name.trim();
  if (!name) throw new Error('Character name must not be empty');
  if (!isRaceId(opts.race)) throw new Error(`Unknown race: ${String(opts.race)}`);
  return {
    version: SAVE_VERSION,
    seed: opts.seed >>> 0,
    rngState: opts.seed >>> 0,
    player: {
      id: 'player',
      name,
      race: opts.race,
      level: 1,
      abilities: { ...(opts.abilities ?? BASE_ABILITIES) },
      proficiencies: [...(opts.proficiencies ?? [])],
    },
    party: [],
    resources: { ...STARTING_RESOURCES },
    flags: {},
    factions: { ...(opts.factions ?? {}) },
    chapter: 'origin',
    createdAt: opts.now,
  };
}

const RESOURCE_LIMITS: Record<ResourceKey, [number, number]> = {
  supplies: [0, Number.MAX_SAFE_INTEGER],
  galleons: [0, Number.MAX_SAFE_INTEGER],
  morale: [-10, 10],
  renown: [0, Number.MAX_SAFE_INTEGER],
};

export function changeResource(state: GameState, key: ResourceKey, delta: number): GameState {
  const [min, max] = RESOURCE_LIMITS[key];
  const value = Math.min(max, Math.max(min, state.resources[key] + delta));
  return { ...state, resources: { ...state.resources, [key]: value } };
}
