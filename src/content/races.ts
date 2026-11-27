import { isSkillId, type SkillId } from '../core/skills';
import { ABILITY_IDS, isRaceId, type Abilities, type AbilityId, type Look, type RaceId } from '../core/state';

export interface RaceDef {
  id: RaceId;
  playable: boolean;
  abilities: Abilities;
  proficiencies: SkillId[];
  factions: Record<string, number>;
  /** Basic attack used when no spell is cast: which ability powers it, damage die, reach. */
  attack: { ability: AbilityId; damage: string; range: number };
  /** Spell ids known at the start of a run. */
  startingSpells: string[];
  /** Boon id every character of this race has. */
  innateBoon: string;
  baseHp: number;
  galleons: number;
  /** What the character creator offers for this race. */
  look: { bodies: ('male' | 'female')[]; heads: Record<'male' | 'female', Look['head'][]>; skins: string[] };
  /** Sprite size multiplier in battle. */
  size: number;
  /** Event knot that opens each run for this race. */
  originEvent: string;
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
  const atk = r.attack;
  if (!atk || !ABILITY_IDS.includes(atk.ability) || !/^\d*d\d+$/.test(atk.damage) || !(atk.range >= 1)) {
    throw new Error(`Race ${r.id}: bad attack ${JSON.stringify(atk)}`);
  }
  if (!Array.isArray(r.startingSpells) || r.startingSpells.length === 0) throw new Error(`Race ${r.id}: no starting spells`);
  if (typeof r.innateBoon !== 'string') throw new Error(`Race ${r.id}: missing innateBoon`);
  if (!Number.isInteger(r.baseHp) || r.baseHp! < 1) throw new Error(`Race ${r.id}: bad baseHp`);
  const look = (raw as { look?: RaceDef['look'] & { size?: number } }).look;
  if (!look?.bodies?.length || !look.skins?.length || !look.heads?.male?.length || !look.heads?.female?.length) {
    throw new Error(`Race ${r.id}: bad look options`);
  }
  if (typeof r.originEvent !== 'string') throw new Error(`Race ${r.id}: missing originEvent`);
  return {
    id: r.id,
    playable: r.playable === true,
    abilities: { ...r.abilities! },
    proficiencies: [...(r.proficiencies as SkillId[])],
    factions: { ...(r.factions ?? {}) },
    attack: { ...atk },
    startingSpells: [...r.startingSpells],
    innateBoon: r.innateBoon,
    baseHp: r.baseHp!,
    galleons: r.galleons ?? 0,
    look: { bodies: [...look.bodies], heads: { male: [...look.heads.male], female: [...look.heads.female] }, skins: [...look.skins] },
    size: look.size ?? 1,
    originEvent: r.originEvent,
  };
}

const modules = import.meta.glob<{ default: unknown }>('../../content/races/*.json', { eager: true });

export const RACES = Object.fromEntries(
  Object.values(modules).map((m) => {
    const race = parseRace(m.default);
    return [race.id, race];
  }),
) as Record<RaceId, RaceDef>;

/** Display order on the character creator. */
export const RACE_ORDER: RaceId[] = ['human_wizard', 'goblin', 'half_giant', 'house_elf', 'centaur', 'veela'];
