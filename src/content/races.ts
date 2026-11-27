import { isSkillId, type SkillId } from '../core/skills';
import { ABILITY_IDS, isRaceId, type Abilities, type AbilityId, type RaceId } from '../core/state';

export interface RaceDef {
  id: RaceId;
  playable: boolean;
  abilities: Abilities;
  proficiencies: SkillId[];
  factions: Record<string, number>;
  /** Ink knot the origin chapter starts at. */
  startKnot: string;
  /** Signature attack in battle: which ability powers it, its damage die and reach. */
  attack: { ability: AbilityId; damage: string; range: number };
}

/** Validate raw JSON so a typo in content fails loudly at startup. */
export function parseRace(raw: unknown): RaceDef {
  const r = raw as Partial<RaceDef> & { proficiencies?: unknown[] };
  if (!isRaceId(r.id)) throw new Error(`Unknown race id: ${String(r.id)}`);
  for (const a of ABILITY_IDS) {
    const v = r.abilities?.[a];
    if (!Number.isInteger(v) || v! < 3 || v! > 20) throw new Error(`Race ${r.id}: bad ${a} score ${String(v)}`);
  }
  for (const p of r.proficiencies ?? []) {
    if (!isSkillId(p)) throw new Error(`Race ${r.id}: unknown skill ${String(p)}`);
  }
  if (typeof r.startKnot !== 'string' || !r.startKnot) throw new Error(`Race ${r.id}: missing startKnot`);
  const atk = r.attack;
  if (!atk || !ABILITY_IDS.includes(atk.ability) || !/^\d*d\d+$/.test(atk.damage) || !(atk.range >= 1)) {
    throw new Error(`Race ${r.id}: bad attack ${JSON.stringify(atk)}`);
  }
  return {
    id: r.id,
    playable: r.playable === true,
    abilities: { ...r.abilities! },
    proficiencies: [...(r.proficiencies as SkillId[])],
    factions: { ...(r.factions ?? {}) },
    startKnot: r.startKnot,
    attack: { ...atk },
  };
}

const modules = import.meta.glob<{ default: unknown }>('../../content/races/*.json', { eager: true });

export const RACES = Object.fromEntries(
  Object.values(modules).map((m) => {
    const race = parseRace(m.default);
    return [race.id, race];
  }),
) as Record<RaceId, RaceDef>;

/** Display order on the race selection screen. */
export const RACE_ORDER: RaceId[] = ['human_wizard', 'goblin', 'half_giant', 'house_elf', 'centaur', 'veela'];
