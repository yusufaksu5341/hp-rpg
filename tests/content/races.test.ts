import { describe, expect, it } from 'vitest';
import { BOONS } from '../../src/content/boons';
import { RACES, parseRace } from '../../src/content/races';
import { SPELLS, spellPool } from '../../src/content/spells';
import { RACE_IDS } from '../../src/core/state';

describe('race content', () => {
  it('has a definition for every race id and all are playable', () => {
    expect(Object.keys(RACES).sort()).toEqual([...RACE_IDS].sort());
    expect(Object.values(RACES).every((r) => r.playable)).toBe(true);
  });

  it('references only existing spells and boons', () => {
    for (const r of Object.values(RACES)) {
      for (const s of r.startingSpells) expect(SPELLS[s], s).toBeDefined();
      expect(BOONS[r.innateBoon]?.innate).toBe(true);
    }
  });

  it('gives every race at least 3 race-only spells to learn', () => {
    for (const r of Object.values(RACES)) {
      const own = spellPool(r.id).filter((s) => !s.pools.includes('common'));
      expect(own.length, r.id).toBeGreaterThanOrEqual(3);
    }
  });

  it('only uses known skills as proficiencies', () => {
    expect(() => parseRace({ ...RACES.goblin, proficiencies: ['juggling'] })).toThrow(/juggling/);
  });

  it('rejects ability scores outside 3..20', () => {
    expect(() => parseRace({ ...RACES.goblin, abilities: { ...RACES.goblin.abilities, str: 25 } })).toThrow();
  });
});
