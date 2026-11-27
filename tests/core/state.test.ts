import { describe, expect, it } from 'vitest';
import {
  RACE_IDS,
  SAVE_VERSION,
  abilityModifier,
  changeGalleons,
  changeHp,
  changeMaxHp,
} from '../../src/core/state';
import { newGame } from '../helpers';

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
    const a = newGame({ name: 'Elara', race: 'human_wizard', seed: 7, now: 1000 });
    const b = newGame({ name: 'Elara', race: 'human_wizard', seed: 7, now: 1000 });
    expect(a).toEqual(b);
  });

  it('starts an active run at full health, before the first node', () => {
    const s = newGame({ name: 'Grak', race: 'goblin', seed: 1, now: 0, maxHp: 18 });
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.player.race).toBe('goblin');
    expect(s).toMatchObject({ hp: 18, maxHp: 18, party: [], position: null, status: 'active', rngState: 1 });
  });

  it('rejects an empty name and an unknown race', () => {
    expect(() => newGame({ name: '  ', race: 'goblin', seed: 1, now: 0 })).toThrow();
    // @ts-expect-error unknown race on purpose
    expect(() => newGame({ name: 'x', race: 'dragon', seed: 1, now: 0 })).toThrow();
  });

  it('knows all six races from the design', () => {
    expect(RACE_IDS).toEqual(['human_wizard', 'half_giant', 'goblin', 'house_elf', 'centaur', 'veela']);
  });

  it('copies proficiencies and factions without sharing references', () => {
    const factions = { ministry: 10 };
    const s = newGame({ name: 'A', race: 'goblin', seed: 1, now: 0, proficiencies: ['stealth'], factions });
    factions.ministry = 99;
    expect(s.player.proficiencies).toEqual(['stealth']);
    expect(s.factions).toEqual({ ministry: 10 });
  });
});

describe('run resources', () => {
  const base = newGame({ name: 'A', race: 'centaur', seed: 1, now: 0, maxHp: 20, galleons: 10 });

  it('never lets galleons go negative', () => {
    expect(changeGalleons(base, -99).galleons).toBe(0);
    expect(changeGalleons(base, 5).galleons).toBe(15);
  });

  it('caps healing at max health', () => {
    expect(changeHp({ ...base, hp: 15 }, 99).hp).toBe(20);
  });

  it('ends the run at 0 health', () => {
    const s = changeHp(base, -99);
    expect(s).toMatchObject({ hp: 0, status: 'dead' });
  });

  it('raising max health also heals by the same amount; lowering clamps', () => {
    expect(changeMaxHp({ ...base, hp: 10 }, 5)).toMatchObject({ maxHp: 25, hp: 15 });
    expect(changeMaxHp(base, -5)).toMatchObject({ maxHp: 15, hp: 15 });
  });
});
