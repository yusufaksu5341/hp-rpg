import { describe, expect, it } from 'vitest';
import { cast, createBattle, type UnitSpec } from '../../src/combat/battle';
import { Rng } from '../../src/core/rng';
import { DEFAULT_LOOK, HONOUR_MAX } from '../../src/core/state';
import { LEARN_COST, changeHonour, honourAllows, settleHonour } from '../../src/run/honour';
import { recruit } from '../../src/run/party';
import { learnSpell, startRun } from '../../src/run/run';

const run = () => startRun({ name: 'Test', race: 'human_wizard', look: DEFAULT_LOOK, seed: 3, now: 0 });

describe('honour', () => {
  it('starts full and stays between 0 and 10', () => {
    expect(run().honour).toBe(HONOUR_MAX);
    expect(changeHonour(run(), 5).honour).toBe(HONOUR_MAX);
    expect(changeHonour(run(), -50).honour).toBe(0);
  });

  it('learning Avada Kedavra costs 3 honour; ordinary spells cost nothing', () => {
    expect(learnSpell(run(), 'avada_kedavra').honour).toBe(HONOUR_MAX - LEARN_COST);
    expect(learnSpell(run(), 'lumos_maxima').honour).toBe(HONOUR_MAX);
  });

  it('good people refuse to join a dishonoured wizard', () => {
    const low = changeHonour(run(), -4);
    expect(honourAllows(low, 'dobby')).toBe(false);
    expect(honourAllows(low, 'firenze')).toBe(true);
  });

  it('each party Unforgivable costs 1 honour after the fight, and those who cannot bear it leave', () => {
    const s = recruit(recruit(changeHonour(run(), -2), 'dobby'), 'firenze');
    const { state, left } = settleHonour(s, 3);
    expect(state.honour).toBe(5);
    expect(left).toEqual(['dobby']);
    expect(state.party.map((c) => c.id)).toEqual(['firenze']);
  });

  it('casting an Unforgivable marks the battle, and Avada Kedavra only works once a battle', () => {
    const hero: UnitSpec = { id: 'player', name: 'H', side: 'player', x: 0, y: 0, maxHp: 20, ac: 12, move: 3, attackBonus: 3, damage: '1d6', range: 1, spells: ['avada_kedavra'], spellAttack: 20 };
    const foe: UnitSpec = { id: 'foe', name: 'F', side: 'enemy', x: 2, y: 0, maxHp: 30, ac: 10, move: 3, attackBonus: 3, damage: '1d6', range: 1 };
    const { state } = cast(createBattle({ width: 6, height: 4, blocked: [], units: [hero, foe] }), new Rng(1), 'player', 'avada_kedavra', 'foe');
    expect(state.dishonour).toBe(1);
    expect(state.units.find((u) => u.id === 'player')!.cooldowns.avada_kedavra).toBeGreaterThan(100);
  });
});
