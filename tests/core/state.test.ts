import { describe, expect, it } from 'vitest';
import {
  RACE_IDS,
  SAVE_VERSION,
  abilityModifier,
  changeResource,
  createNewGame,
} from '../../src/core/state';

describe('abilityModifier', () => {
  it.each([
    [1, -5],
    [8, -1],
    [9, -1],
    [10, 0],
    [11, 0],
    [12, 1],
    [20, 5],
  ])('score %i -> %i', (score, mod) => {
    expect(abilityModifier(score)).toBe(mod);
  });
});

describe('createNewGame', () => {
  it('is deterministic for a given seed and time', () => {
    const a = createNewGame({ name: 'Elara', race: 'human_wizard', seed: 7, now: 1000 });
    const b = createNewGame({ name: 'Elara', race: 'human_wizard', seed: 7, now: 1000 });
    expect(a).toEqual(b);
  });

  it('starts with the player alone, chapter 0 and the current save version', () => {
    const s = createNewGame({ name: 'Grak', race: 'goblin', seed: 1, now: 0 });
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.player.race).toBe('goblin');
    expect(s.party).toEqual([]);
    expect(s.chapter).toBe('origin');
    expect(s.rngState).toBe(1);
  });

  it('rejects an empty name and an unknown race', () => {
    expect(() => createNewGame({ name: '  ', race: 'goblin', seed: 1, now: 0 })).toThrow();
    // @ts-expect-error unknown race on purpose
    expect(() => createNewGame({ name: 'x', race: 'dragon', seed: 1, now: 0 })).toThrow();
  });

  it('knows all six races from the design', () => {
    expect(RACE_IDS).toEqual(['human_wizard', 'half_giant', 'goblin', 'house_elf', 'centaur', 'veela']);
  });
});

describe('changeResource', () => {
  const base = createNewGame({ name: 'A', race: 'centaur', seed: 1, now: 0 });

  it('returns a new state and leaves the old one untouched', () => {
    const next = changeResource(base, 'galleons', 5);
    expect(next.resources.galleons).toBe(base.resources.galleons + 5);
    expect(next).not.toBe(base);
  });

  it('never lets supplies, galleons or renown go negative', () => {
    expect(changeResource(base, 'supplies', -9999).resources.supplies).toBe(0);
    expect(changeResource(base, 'galleons', -9999).resources.galleons).toBe(0);
    expect(changeResource(base, 'renown', -9999).resources.renown).toBe(0);
  });

  it('clamps morale to -10..10', () => {
    expect(changeResource(base, 'morale', 99).resources.morale).toBe(10);
    expect(changeResource(base, 'morale', -99).resources.morale).toBe(-10);
  });
});

describe('createNewGame with race data', () => {
  it('copies proficiencies and factions without sharing references', () => {
    const factions = { ministry: 10 };
    const s = createNewGame({ name: 'A', race: 'goblin', seed: 1, now: 0, proficiencies: ['stealth'], factions });
    factions.ministry = 99;
    expect(s.player.proficiencies).toEqual(['stealth']);
    expect(s.factions).toEqual({ ministry: 10 });
  });
});
