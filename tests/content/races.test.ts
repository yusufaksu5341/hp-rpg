import { describe, expect, it } from 'vitest';
import { RACES, parseRace } from '../../src/content/races';
import { RACE_IDS } from '../../src/core/state';

describe('race content', () => {
  it('has a definition for every race id', () => {
    expect(Object.keys(RACES).sort()).toEqual([...RACE_IDS].sort());
  });

  it('marks exactly human_wizard and goblin as playable in M1', () => {
    const playable = Object.values(RACES).filter((r) => r.playable).map((r) => r.id);
    expect(playable.sort()).toEqual(['goblin', 'human_wizard']);
  });

  it('only uses known skills as proficiencies', () => {
    expect(() => parseRace({ ...RACES.goblin, proficiencies: ['juggling'] })).toThrow(/juggling/);
  });

  it('rejects ability scores outside 3..20', () => {
    expect(() => parseRace({ ...RACES.goblin, abilities: { ...RACES.goblin.abilities, str: 25 } })).toThrow();
  });
});
