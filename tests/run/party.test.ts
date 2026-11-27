import { describe, expect, it } from 'vitest';
import { ENCOUNTERS, buildBattle } from '../../src/combat/encounters';
import { COMPANIONS } from '../../src/content/companions';
import { DEFAULT_LOOK, type GameState } from '../../src/core/state';
import { enterNode, finishBattle } from '../../src/run/flow';
import { MAX_COMPANIONS, applyBattleHp, recruit } from '../../src/run/party';
import { restHeal, startRun } from '../../src/run/run';

const fresh = () => startRun({ name: 'T', race: 'goblin', look: DEFAULT_LOOK, seed: 5, now: 0 });
const withTwo = () => recruit(recruit(fresh(), 'sirius'), 'hagrid');
const withThree = () => recruit(withTwo(), 'lupin');

describe('party', () => {
  it('ships at least three companions with different races', () => {
    const races = new Set(Object.values(COMPANIONS).map((c) => c.race));
    expect(Object.keys(COMPANIONS).length).toBeGreaterThanOrEqual(3);
    expect(races.size).toBeGreaterThanOrEqual(3);
  });

  it('recruits at full health, at most three, never twice', () => {
    const s = withThree();
    expect(MAX_COMPANIONS).toBe(3);
    expect(s.party.map((c) => c.id)).toEqual(['sirius', 'hagrid', 'lupin']);
    expect(s.party[0]).toEqual({ id: 'sirius', hp: 20, maxHp: 20 });
    expect(recruit(s, 'dobby').party).toHaveLength(MAX_COMPANIONS);
    expect(recruit(recruit(fresh(), 'dobby'), 'dobby').party).toHaveLength(1);
  });

  it('carries HP out of a battle and removes fallen companions', () => {
    const { state, fallen } = applyBattleHp(withTwo(), { player: 5, 'companion:sirius': 3, 'companion:hagrid': 0 });
    expect(state.party).toEqual([{ id: 'sirius', hp: 3, maxHp: 20 }]);
    expect(fallen).toEqual(['hagrid']);
  });

  it('resting heals companions by 30% too', () => {
    const s = { ...withTwo(), party: withTwo().party.map((c) => ({ ...c, hp: 1 })) };
    expect(restHeal(s).party.map((c) => c.hp)).toEqual([1 + Math.ceil(20 * 0.3), 1 + Math.ceil(32 * 0.3)]);
  });

  it.each(Object.keys(ENCOUNTERS))('%s: companions stand on free tiles next to the player', (id) => {
    const b = buildBattle(ENCOUNTERS[id]!, withTwo(), 'en');
    const tiles = b.units.map((u) => `${u.x},${u.y}`);
    expect(new Set(tiles).size).toBe(tiles.length);
    for (const u of b.units) expect(b.blocked.some(([x, y]) => x === u.x && y === u.y)).toBe(false);
    expect(b.units.filter((u) => u.side === 'player').map((u) => u.id)).toEqual(['player', 'companion:sirius', 'companion:hagrid']);
    expect(b.units.find((u) => u.id === 'companion:hagrid')!.spells).toEqual(['umbrella_jinx']);
  });

  it('reward screens list companions who fell', () => {
    let s: GameState = withTwo();
    const node = s.map.nodes.find((n) => n.row === 0)!;
    s = enterNode(s, node.row, node.col);
    const won = finishBattle(s, 'won', { player: 9, 'companion:sirius': 0, 'companion:hagrid': 20 });
    expect(won.pending).toMatchObject({ type: 'reward', fallen: ['sirius'] });
    expect(won.party.map((c) => c.id)).toEqual(['hagrid']);
  });
});
