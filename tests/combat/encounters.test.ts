import { describe, expect, it } from 'vitest';
import { ENCOUNTERS, buildBattle, chooseEncounter, playerUnit } from '../../src/combat/encounters';
import { Rng } from '../../src/core/rng';
import { DEFAULT_LOOK } from '../../src/core/state';
import { addBoon, startRun } from '../../src/run/run';

const human = () => startRun({ name: 'Elara', race: 'human_wizard', look: DEFAULT_LOOK, seed: 1, now: 0 });

describe('encounters', () => {
  it('derives player stats from abilities, race, run HP and boons', () => {
    // int 15 (+2), dex 12 (+1), level 1 (prof +2), innate wand training +1 spell attack
    const s = { ...human(), hp: 9 };
    expect(playerUnit(s, 1, 2)).toMatchObject({
      hp: 9, ac: 12, move: 3, attackBonus: 4, damage: '1d8+2', range: 4, spellAttack: 5, saveDc: 12, spells: ['stupefy', 'expelliarmus', 'protego'],
    });
    const booted = addBoon(addBoon(s, 'seven_league_boots'), 'dragonhide_coat');
    expect(playerUnit(booted, 0, 0)).toMatchObject({ move: 4, ac: 13 });
  });

  it.each(Object.keys(ENCOUNTERS))('%s builds with localized names and no overlapping or blocked units', (id) => {
    const s = buildBattle(ENCOUNTERS[id]!, human(), 'tr');
    const tiles = s.units.map((u) => `${u.x},${u.y}`);
    expect(new Set(tiles).size).toBe(tiles.length);
    for (const u of s.units) {
      expect(s.blocked.some(([x, y]) => x === u.x && y === u.y)).toBe(false);
      expect(u.x).toBeLessThan(s.width);
      expect(u.y).toBeLessThan(s.height);
    }
  });

  it('has battles from row 0, elites from row 4 and a boss', () => {
    expect(chooseEncounter(new Rng(1), 'battle', 0).minRow).toBe(0);
    expect(chooseEncounter(new Rng(1), 'elite', 4).tier).toBe('elite');
    expect(chooseEncounter(new Rng(1), 'boss', 11).tier).toBe('boss');
    expect(() => chooseEncounter(new Rng(1), 'elite', 0)).toThrow();
  });
});
