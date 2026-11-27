import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import {
  attack,
  canAttack,
  cast,
  castProblem,
  createBattle,
  currentUnit,
  endTurn,
  reachableTiles,
  type BattleState,
  type UnitSpec,
} from '../../src/combat/battle';
import { enemyTurn } from '../../src/combat/ai';

const mage: UnitSpec = {
  id: 'mage', name: 'Mage', side: 'player', x: 0, y: 0, maxHp: 20, ac: 12, move: 3, attackBonus: 4,
  damage: '1d6', range: 1, spellAttack: 5, saveDc: 13, saves: { dex: 0, con: 0, str: 0 },
  spells: ['stupefy', 'impedimenta', 'episkey', 'protego', 'depulso', 'incendio'],
};
const ally: UnitSpec = { id: 'ally', name: 'Ally', side: 'player', x: 0, y: 1, maxHp: 10, hp: 3, ac: 11, move: 3, attackBonus: 3, damage: '1d6', range: 1 };
const foe: UnitSpec = {
  id: 'foe', name: 'Foe', side: 'enemy', x: 3, y: 0, maxHp: 20, ac: 10, move: 3, attackBonus: 3, damage: '1d6', range: 1,
  saves: { dex: 1, con: 1, str: 1 },
};

const battle = (units: UnitSpec[] = [mage, ally, foe]): BattleState => createBattle({ width: 8, height: 6, blocked: [], units });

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

const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;

describe('casting', () => {
  it('a hit with Stupefy deals damage, stuns, and starts the cooldown', () => {
    // spell attack d20 = 10 (+5 = 15 vs AC 10), damage d6 = 4
    const { state, outcome } = cast(battle(), scripted(10, 4), 'mage', 'stupefy', 'foe');
    expect(outcome).toMatchObject({ landed: true, damage: 4, status: 'stunned' });
    expect(unit(state, 'foe').hp).toBe(16);
    expect(unit(state, 'mage').cooldowns.stupefy).toBe(3);
  });

  it('a stunned enemy loses its next turn', () => {
    const { state } = cast(battle(), scripted(10, 4), 'mage', 'stupefy', 'foe');
    // Turn passed to foe, who was stunned and skipped -> back to the player side.
    expect(currentUnit(state).side).toBe('player');
    expect(state.log).toContainEqual({ type: 'stunned', unitId: 'foe' });
  });

  it('save spells land when the target fails its save, and deal half damage when it succeeds', () => {
    // target save d20 = 5 (+1 = 6 vs DC 13) fails -> damage d4 = 3, slowed
    const fail = cast(battle(), scripted(5, 3), 'mage', 'impedimenta', 'foe');
    expect(fail.outcome).toMatchObject({ landed: true, damage: 3, status: 'slowed' });
    // save d20 = 15 succeeds -> half of d4 = 4 -> 2, no status
    const pass = cast(battle(), scripted(15, 4), 'mage', 'impedimenta', 'foe');
    expect(pass.outcome).toMatchObject({ landed: false, damage: 2 });
    expect(pass.outcome.status).toBeUndefined();
  });

  it('slowed units move at most 1 tile', () => {
    const { state } = cast(battle(), scripted(5, 3), 'mage', 'impedimenta', 'foe');
    expect(currentUnit(state).id).toBe('foe');
    expect(reachableTiles(state, 'foe').every(([x, y]) => Math.abs(x - 3) + Math.abs(y) <= 1)).toBe(true);
  });

  it('heals an ally up to max health and refuses enemy targets', () => {
    const { outcome, state } = cast(battle(), scripted(8, 0), 'mage', 'episkey', 'ally');
    // 1d8+2 with d8 = 8 -> 10, capped at missing 7
    expect(outcome.healed).toBe(7);
    expect(unit(state, 'ally').hp).toBe(10);
    expect(castProblem(battle(), 'mage', 'episkey', 'foe')).toMatch(/ally/);
  });

  it('a ward absorbs damage before health', () => {
    let s = cast(battle(), scripted(), 'mage', 'protego', 'mage').state; // shield 6
    expect(unit(s, 'mage').statuses.shield).toBe(6);
    s = { ...s, units: s.units.map((u) => (u.id === 'foe' ? { ...u, x: 1, y: 0 } : u)) };
    expect(currentUnit(s).id).toBe('foe');
    const { state } = attack(s, scripted(15, 6), 'foe', 'mage'); // 1d6 = 6 + 0 -> 6 absorbed
    expect(unit(state, 'mage').hp).toBe(20);
    expect(unit(state, 'mage').statuses.shield).toBeUndefined();
  });

  it('pushes stop at the edge of the map', () => {
    const s = battle([mage, { ...foe, x: 6, y: 0 }]);
    const near = { ...s, units: s.units.map((u) => (u.id === 'mage' ? { ...u, x: 4 } : u)) };
    const { outcome } = cast(near, scripted(15, 2), 'mage', 'depulso', 'foe');
    expect(outcome.pushedTo).toEqual([7, 0]);
  });

  it('burning hurts at the start of the burning unit turn and can end the battle', () => {
    const s = battle([mage, { ...foe, hp: 3 }]);
    // incendio: attack 15 hits, d8 = 1 -> foe at 2 hp, burning 2
    const { state } = cast(s, scripted(15, 1), 'mage', 'incendio', 'foe');
    expect(state.log[0]).toMatchObject({ type: 'burn', unitId: 'foe', damage: 2, downed: true });
    expect(state.result).toBe('won');
  });

  it('cooldowns block a recast until they tick down', () => {
    // Foe is stunned and skipped, so the mage acts again right away with Stupefy at 2.
    const s = cast(battle([mage, foe]), scripted(10, 4), 'mage', 'stupefy', 'foe').state;
    expect(currentUnit(s).id).toBe('mage');
    expect(unit(s, 'mage').cooldowns.stupefy).toBe(2);
    expect(castProblem(s, 'mage', 'stupefy', 'foe')).toMatch(/cooldown/);
  });

  it('disarmed units can neither attack nor cast', () => {
    let s = battle([mage, { ...foe, x: 1, y: 0, spells: ['expelliarmus'], spellAttack: 5 }]);
    s = endTurn(s);
    // foe disarms the mage: attack 15 hits, d4 = 1
    s = cast(s, scripted(15, 1), 'foe', 'expelliarmus', 'mage').state;
    expect(currentUnit(s).id).toBe('mage');
    expect(canAttack(s, 'mage', 'foe')).toBe(false);
    expect(castProblem(s, 'mage', 'stupefy', 'foe')).toMatch(/disarmed/);
  });

  it('the allure boon makes enemy attacks against you worse', () => {
    const s = battle([{ ...mage, mods: { enemyAttack: -1 } }, { ...foe, x: 1, y: 0 }]);
    const turn = endTurn(s);
    // d20 = 9 + 3 - 1 = 11 vs AC 12 misses (would hit without the boon? 12 >= 12 yes)
    expect(attack(turn, scripted(9), 'foe', 'mage').outcome.hit).toBe(false);
  });
});

describe('enemy spellcasters', () => {
  it('cast a ready spell instead of walking over', () => {
    let s = battle([mage, { ...foe, x: 4, y: 0, spells: ['stupefy'], spellAttack: 4 }]);
    s = endTurn(s);
    const { events } = enemyTurn(s, scripted(15, 3));
    expect(events.map((e) => e.type)).toEqual(['cast']);
  });
});
