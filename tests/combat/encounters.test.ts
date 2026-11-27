import { describe, expect, it } from 'vitest';
import { ENCOUNTERS, buildBattle, playerUnit } from '../../src/combat/encounters';
import { RACES } from '../../src/content/races';
import { createNewGame } from '../../src/core/state';

describe('encounters', () => {
  const human = createNewGame({ name: 'Elara', race: 'human_wizard', seed: 1, now: 0, abilities: RACES.human_wizard.abilities });

  it('derives player stats from abilities and race attack', () => {
    // int 15 (+2), dex 12 (+1), con 10 (+0), level 1 (prof +2)
    expect(playerUnit(human.player, RACES.human_wizard, 1, 2)).toMatchObject({
      maxHp: 12, ac: 12, move: 3, attackBonus: 4, damage: '1d8+2', range: 4,
    });
  });

  it('builds the road ambush with localized names and no overlapping units', () => {
    const s = buildBattle(ENCOUNTERS.road_ambush!, human.player, RACES.human_wizard, 'tr');
    expect(s.units.find((u) => u.id === 'snatcher_boss')!.name).toBe('Yakalayıcı Reisi');
    const tiles = s.units.map((u) => `${u.x},${u.y}`);
    expect(new Set(tiles).size).toBe(tiles.length);
    for (const u of s.units) {
      expect(s.blocked.some(([x, y]) => x === u.x && y === u.y)).toBe(false);
    }
  });
});
