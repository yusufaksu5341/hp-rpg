import type { RaceDef } from '../content/races';
import { abilityModifier, proficiencyBonus, type Character } from '../core/state';
import type { Locale } from '../i18n/i18n';
import { createBattle, type BattleState, type UnitSpec } from './battle';

type LocalName = Partial<Record<Locale, string>> & { en: string };

interface UnitData extends Omit<UnitSpec, 'name' | 'side'> {
  name: LocalName;
}

export interface EncounterDef {
  id: string;
  width: number;
  height: number;
  blocked: [number, number][];
  playerStart: [number, number];
  allies: UnitData[];
  enemies: UnitData[];
}

/** Battle stats for the player character, derived from abilities and race. */
export function playerUnit(c: Character, race: RaceDef, x: number, y: number): UnitSpec {
  const con = abilityModifier(c.abilities.con);
  const dex = abilityModifier(c.abilities.dex);
  const power = abilityModifier(c.abilities[race.attack.ability]);
  return {
    id: 'player',
    name: c.name,
    side: 'player',
    x,
    y,
    maxHp: Math.max(6, 12 + con * 2),
    ac: 11 + dex,
    move: dex >= 2 ? 4 : 3,
    attackBonus: proficiencyBonus(c.level) + power,
    damage: power === 0 ? race.attack.damage : `${race.attack.damage}${power > 0 ? '+' : ''}${power}`,
    range: race.attack.range,
  };
}

export function buildBattle(def: EncounterDef, c: Character, race: RaceDef, locale: Locale): BattleState {
  const name = (n: LocalName) => n[locale] ?? n.en;
  const [px, py] = def.playerStart;
  return createBattle({
    width: def.width,
    height: def.height,
    blocked: def.blocked,
    units: [
      playerUnit(c, race, px, py),
      ...def.allies.map((u) => ({ ...u, name: name(u.name), side: 'player' as const })),
      ...def.enemies.map((u) => ({ ...u, name: name(u.name), side: 'enemy' as const })),
    ],
  });
}

const modules = import.meta.glob<{ default: EncounterDef }>('../../content/encounters/*.json', { eager: true });

export const ENCOUNTERS: Record<string, EncounterDef> = Object.fromEntries(
  Object.values(modules).map((m) => [m.default.id, m.default]),
);
