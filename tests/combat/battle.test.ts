import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import {
  attack,
  createBattle,
  currentUnit,
  endTurn,
  moveUnit,
  reachableTiles,
  type BattleState,
  type UnitSpec,
} from '../../src/combat/battle';
import { enemyTurn } from '../../src/combat/ai';

const hero: UnitSpec = { id: 'hero', name: 'Hero', side: 'player', x: 0, y: 0, maxHp: 12, ac: 12, move: 3, attackBonus: 4, damage: '1d8+2', range: 4 };
const ally: UnitSpec = { id: 'ally', name: 'Ally', side: 'player', x: 0, y: 2, maxHp: 10, ac: 11, move: 3, attackBonus: 3, damage: '1d6+1', range: 1 };
const thug: UnitSpec = { id: 'thug', name: 'Thug', side: 'enemy', x: 4, y: 0, maxHp: 8, ac: 10, move: 3, attackBonus: 3, damage: '1d6+1', range: 1 };

function battle(units: UnitSpec[] = [hero, ally, thug], blocked: [number, number][] = []): BattleState {
  return createBattle({ width: 8, height: 6, blocked, units });
}

/** Rng whose d20/dice faces are scripted. */
function scripted(...faces: number[]): Rng {
  const rng = new Rng(0);
  let i = 0;
  rng.int = () => {
    const v = faces[i++];
    if (v === undefined) throw new Error('script exhausted');
    return v;
  };
  return rng;
}

describe('battle setup and turns', () => {
  it('starts with the first player unit', () => {
    expect(currentUnit(battle()).id).toBe('hero');
  });

  it('alternates sides: player, enemy, player', () => {
    let s = battle();
    s = endTurn(s);
    expect(currentUnit(s).id).toBe('thug');
    s = endTurn(s);
    expect(currentUnit(s).id).toBe('ally');
    s = endTurn(s);
    expect(currentUnit(s).id).toBe('thug');
    s = endTurn(s);
    expect(currentUnit(s).id).toBe('hero');
  });

  it('skips units that are down', () => {
    let s = battle();
    s = { ...s, units: s.units.map((u) => (u.id === 'ally' ? { ...u, hp: 0 } : u)) };
    s = endTurn(endTurn(s));
    expect(currentUnit(s).id).toBe('hero');
  });
});

describe('movement', () => {
  it('reaches tiles within move range, not through blocked or occupied ones', () => {
    const s = battle([hero, ally, thug], [[1, 0]]);
    const tiles = reachableTiles(s, 'hero').map(([x, y]) => `${x},${y}`);
    expect(tiles).not.toContain('1,0'); // blocked
    expect(tiles).not.toContain('0,2'); // occupied by ally
    expect(tiles).toContain('0,1');
    expect(tiles).toContain('2,1'); // around the block: (0,1)->(1,1)->(2,1)
    expect(tiles).not.toContain('3,0'); // would need 5 steps around the block
  });

  it('moves a unit once per turn', () => {
    let s = moveUnit(battle(), 'hero', 0, 1);
    expect(s.units.find((u) => u.id === 'hero')).toMatchObject({ x: 0, y: 1, moved: true });
    expect(() => moveUnit(s, 'hero', 0, 0)).toThrow(/already moved/);
  });

  it('rejects occupied, out-of-bounds and out-of-range tiles', () => {
    const s = battle();
    expect(() => moveUnit(s, 'hero', 0, 2)).toThrow();
    expect(() => moveUnit(s, 'hero', -1, 0)).toThrow();
    expect(() => moveUnit(s, 'hero', 4, 0)).toThrow();
  });

  it('only lets the active unit act', () => {
    expect(() => moveUnit(battle(), 'thug', 4, 0)).toThrow(/not .* turn/);
  });
});

describe('attacks', () => {
  it('hits when d20 + bonus >= AC and deals damage', () => {
    // d20 = 10 (+4 = 14 vs AC 10), damage d8 = 5 (+2 = 7)
    const { state, outcome } = attack(battle(), scripted(10, 5), 'hero', 'thug');
    expect(outcome).toMatchObject({ hit: true, damage: 7 });
    expect(state.units.find((u) => u.id === 'thug')!.hp).toBe(1);
  });

  it('misses below AC and on a natural 1', () => {
    expect(attack(battle(), scripted(5), 'hero', 'thug').outcome.hit).toBe(false);
    expect(attack(battle(), scripted(1), 'hero', 'thug').outcome.hit).toBe(false);
  });

  it('doubles damage dice on a natural 20', () => {
    const { outcome } = attack(battle(), scripted(20, 3, 4), 'hero', 'thug');
    expect(outcome).toMatchObject({ hit: true, critical: true, damage: 3 + 4 + 2 });
  });

  it('rejects targets out of range or on the same side', () => {
    const s = battle([hero, ally, { ...thug, x: 7, y: 5 }]);
    expect(() => attack(s, scripted(10, 5), 'hero', 'thug')).toThrow(/range/);
    expect(() => attack(battle(), scripted(10, 5), 'hero', 'ally')).toThrow(/same side/);
  });

  it('ends the battle exactly once when the last enemy falls', () => {
    const { state } = attack(battle(), scripted(20, 8, 8), 'hero', 'thug');
    expect(state.result).toBe('won');
    expect(() => endTurn(state)).toThrow(/over/);
  });

  it('is lost when every player unit is down', () => {
    let s = battle([hero, thug]);
    s = endTurn(s);
    s = { ...s, units: s.units.map((u) => (u.id === 'thug' ? { ...u, x: 1, y: 0 } : u)) };
    const { state } = attack(s, scripted(20, 6, 6), 'thug', 'hero');
    expect(state.result).toBe('lost');
  });
});

describe('enemy AI', () => {
  it('attacks an adjacent target without moving', () => {
    let s = battle([hero, { ...thug, x: 1, y: 0 }]);
    s = endTurn(s);
    const { events } = enemyTurn(s, scripted(10, 3));
    expect(events.map((e) => e.type)).toEqual(['attack']);
  });

  it('moves toward the nearest player unit and attacks if it reaches', () => {
    let s = battle([hero, { ...thug, x: 3, y: 0 }]);
    s = endTurn(s);
    const { state, events } = enemyTurn(s, scripted(10, 3));
    expect(events.map((e) => e.type)).toEqual(['move', 'attack']);
    const t = state.units.find((u) => u.id === 'thug')!;
    expect(Math.abs(t.x - 0) + Math.abs(t.y - 0)).toBe(1);
  });

  it('just moves closer when the target is too far', () => {
    let s = battle([hero, { ...thug, x: 7, y: 5 }]);
    s = endTurn(s);
    const { state, events } = enemyTurn(s, scripted());
    expect(events.map((e) => e.type)).toEqual(['move']);
    const t = state.units.find((u) => u.id === 'thug')!;
    expect(t.x + t.y).toBe(12 - 3);
  });
});
