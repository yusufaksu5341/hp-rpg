import { describe, expect, it } from 'vitest';
import { RACES, RACE_ORDER } from '../../src/content/races';
import { SPELLS } from '../../src/content/spells';
import { Rng } from '../../src/core/rng';
import { DEFAULT_LOOK, type RaceId } from '../../src/core/state';
import { nextNodes } from '../../src/run/map';
import {
  addBoon,
  afterBattle,
  gainGalleons,
  learnSpell,
  moveTo,
  price,
  randomBoon,
  restHeal,
  spellChoices,
  startRun,
} from '../../src/run/run';

const start = (race: RaceId = 'human_wizard', seed = 4) =>
  startRun({ name: 'Elara', race, look: DEFAULT_LOOK, seed, now: 0 });

describe('startRun', () => {
  it.each(RACE_ORDER)('%s starts with its own spells, innate boon and full health', (race) => {
    const s = startRun({ name: 'X', race, look: DEFAULT_LOOK, seed: 1, now: 0 });
    expect(s.spells).toEqual(RACES[race].startingSpells);
    expect(s.boons).toEqual([RACES[race].innateBoon]);
    expect(s.hp).toBe(s.maxHp);
    expect(s.position).toBeNull();
    for (const id of s.spells) expect(SPELLS[id]).toBeDefined();
  });

  it('applies the half-giant max-health boon', () => {
    const giant = startRun({ name: 'X', race: 'half_giant', look: DEFAULT_LOOK, seed: 1, now: 0 });
    // base 22 + con 16 (+3)*2 + giant blood 4
    expect(giant.maxHp).toBe(22 + 6 + 4);
  });
});

describe('moving on the map', () => {
  it('only allows connected nodes', () => {
    const s = start();
    const first = nextNodes(s.map, null)[0]!;
    const moved = moveTo(s, first.row, first.col);
    expect(moved.position).toEqual({ row: 0, col: first.col });
    expect(() => moveTo(moved, 5, 0)).toThrow();
  });
});

describe('rewards', () => {
  it('offers 3 distinct unknown spells from the race pool', () => {
    const s = start('goblin');
    const picks = spellChoices(s, new Rng(3));
    expect(picks).toHaveLength(3);
    expect(new Set(picks.map((p) => p.id)).size).toBe(3);
    for (const p of picks) {
      expect(s.spells).not.toContain(p.id);
      expect(p.pools.includes('common') || p.pools.includes('goblin')).toBe(true);
    }
  });

  it('never offers spells from another race pool', () => {
    const s = start('goblin');
    for (let seed = 1; seed < 60; seed++) {
      for (const p of spellChoices(s, new Rng(seed))) expect(p.pools.some((x) => x === 'common' || x === 'goblin')).toBe(true);
    }
  });

  it('learning a spell twice keeps one copy', () => {
    const s = learnSpell(learnSpell(start(), 'protego'), 'protego');
    expect(s.spells.filter((x) => x === 'protego')).toHaveLength(1);
  });

  it('boons raise max health immediately and are not offered twice', () => {
    const s = addBoon(start(), 'chocolate_frog');
    expect(s.maxHp - start().maxHp).toBe(6);
    expect(s.hp).toBe(s.maxHp);
    for (let seed = 1; seed < 30; seed++) expect(randomBoon(s, new Rng(seed))).not.toBe('chocolate_frog');
    expect(randomBoon(s, new Rng(1))).not.toBe('wand_training');
  });

  it('gold boons and goblin discounts apply', () => {
    const s = addBoon(start(), 'gringotts_key');
    expect(gainGalleons({ ...s, galleons: 0 }, 20).galleons).toBe(25);
    expect(price(start('goblin'), 100)).toBe(80);
  });

  it('resting heals 30% rounded up, capped at max', () => {
    const s = start();
    expect(restHeal({ ...s, hp: 1 }).hp).toBe(1 + Math.ceil(s.maxHp * 0.3));
    expect(restHeal(s).hp).toBe(s.maxHp);
  });

  it('after a battle, HP carries over, unicorn hair heals, and 0 HP ends the run', () => {
    const s = addBoon(start(), 'unicorn_hair');
    // 5 + 15% of max health (rounded up) + 4 from unicorn hair.
    expect(afterBattle(s, 5).hp).toBe(5 + Math.ceil(s.maxHp * 0.15) + 4);
    expect(afterBattle(s, 0).status).toBe('dead');
  });
});

describe('Hogwarts houses', () => {
  it.each([
    ['gryffindor', 'house_gryffindor'],
    ['slytherin', 'house_slytherin'],
    ['ravenclaw', 'house_ravenclaw'],
    ['hufflepuff', 'house_hufflepuff'],
  ] as const)('%s adds its house boon', (house, boonId) => {
    const s = startRun({ name: 'X', race: 'human_wizard', look: DEFAULT_LOOK, seed: 1, now: 0, house });
    expect(s.player.house).toBe(house);
    expect(s.boons).toContain(boonId);
  });

  it('Gryffindor courage raises max health by 4', () => {
    const plain = startRun({ name: 'X', race: 'human_wizard', look: DEFAULT_LOOK, seed: 1, now: 0 });
    const lion = startRun({ name: 'X', race: 'human_wizard', look: DEFAULT_LOOK, seed: 1, now: 0, house: 'gryffindor' });
    expect(lion.maxHp - plain.maxHp).toBe(4);
  });

  it('records visited map nodes for the footsteps', () => {
    const s = start();
    const first = nextNodes(s.map, null)[0]!;
    expect(moveTo(s, first.row, first.col).visited).toEqual([[first.row, first.col]]);
  });
});
