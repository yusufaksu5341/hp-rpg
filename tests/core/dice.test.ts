import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import {
  DiceNotationError,
  rollD20,
  rollDie,
  rollNotation,
  skillCheck,
  successChance,
} from '../../src/core/dice';

/** An Rng stand-in that returns scripted d20 faces in order. */
function scripted(...faces: number[]): Rng {
  const rng = new Rng(0);
  let i = 0;
  rng.int = (min: number, max: number) => {
    const v = faces[i++];
    if (v === undefined) throw new Error('script exhausted');
    if (v < min || v > max) throw new Error(`face ${v} outside [${min}, ${max}]`);
    return v;
  };
  return rng;
}

describe('rollDie', () => {
  it('rolls within [1, sides]', () => {
    const rng = new Rng(5);
    for (let i = 0; i < 1000; i++) {
      const v = rollDie(rng, 6);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
    }
  });

  it('rejects sides < 1', () => {
    expect(() => rollDie(new Rng(1), 0)).toThrow(RangeError);
  });
});

describe('rollD20', () => {
  it('normal keeps the single roll', () => {
    expect(rollD20(scripted(13))).toEqual({ kept: 13, rolls: [13] });
  });
  it('advantage keeps the higher', () => {
    expect(rollD20(scripted(4, 17), 'advantage')).toEqual({ kept: 17, rolls: [4, 17] });
  });
  it('disadvantage keeps the lower', () => {
    expect(rollD20(scripted(4, 17), 'disadvantage')).toEqual({ kept: 4, rolls: [4, 17] });
  });
});

describe('rollNotation', () => {
  it('parses NdM+K', () => {
    const r = rollNotation(scripted(3, 5), '2d6+3');
    expect(r).toEqual({ total: 11, rolls: [3, 5], modifier: 3 });
  });
  it('parses NdM-K and dM', () => {
    expect(rollNotation(scripted(2), 'd8-1')).toEqual({ total: 1, rolls: [2], modifier: -1 });
    expect(rollNotation(scripted(20), 'd20').total).toBe(20);
  });
  it('tolerates whitespace and upper case', () => {
    expect(rollNotation(scripted(4, 4), ' 2D4 + 1 ').total).toBe(9);
  });
  it.each(['', 'abc', '0d6', '2d0', 'd', '2d6+', '101d6', '2d6+3+1'])(
    'throws DiceNotationError for %j',
    (bad) => {
      expect(() => rollNotation(new Rng(1), bad)).toThrow(DiceNotationError);
    },
  );
});

describe('skillCheck', () => {
  it('succeeds when total >= dc', () => {
    const r = skillCheck(scripted(12), { modifier: 3, dc: 15 });
    expect(r).toMatchObject({ natural: 12, total: 15, dc: 15, outcome: 'success' });
  });
  it('fails when total < dc', () => {
    expect(skillCheck(scripted(11), { modifier: 3, dc: 15 }).outcome).toBe('failure');
  });
  it('natural 20 is a critical success even if total < dc', () => {
    expect(skillCheck(scripted(20), { modifier: -5, dc: 30 }).outcome).toBe('critical_success');
  });
  it('natural 1 is a critical failure even if total >= dc', () => {
    expect(skillCheck(scripted(1), { modifier: 20, dc: 5 }).outcome).toBe('critical_failure');
  });
  it('crit rules use the kept die under advantage', () => {
    const r = skillCheck(scripted(1, 20), { modifier: 0, dc: 15, mode: 'advantage' });
    expect(r).toMatchObject({ natural: 20, rolls: [1, 20], outcome: 'critical_success' });
  });
  it('crit rules use the kept die under disadvantage', () => {
    const r = skillCheck(scripted(1, 20), { modifier: 10, dc: 5, mode: 'disadvantage' });
    expect(r.outcome).toBe('critical_failure');
  });
});

describe('successChance', () => {
  it('is 0.5 for +0 vs DC 11', () => {
    expect(successChance(0, 11)).toBeCloseTo(0.5);
  });
  it('is 0.75 with advantage and 0.25 with disadvantage for +0 vs DC 11', () => {
    expect(successChance(0, 11, 'advantage')).toBeCloseTo(0.75);
    expect(successChance(0, 11, 'disadvantage')).toBeCloseTo(0.25);
  });
  it('clamps to 5%..95% because natural 1 and 20 always apply', () => {
    expect(successChance(0, 40)).toBeCloseTo(0.05);
    expect(successChance(30, 5)).toBeCloseTo(0.95);
  });
  it('agrees with a large simulation', () => {
    const rng = new Rng(2024);
    let wins = 0;
    const n = 20_000;
    for (let i = 0; i < n; i++) {
      const o = skillCheck(rng, { modifier: 4, dc: 15, mode: 'advantage' }).outcome;
      if (o === 'success' || o === 'critical_success') wins++;
    }
    expect(wins / n).toBeCloseTo(successChance(4, 15, 'advantage'), 1);
  });
});
