import { describe, expect, it } from 'vitest';
import { ENCOUNTERS, buildBattle } from '../../src/combat/encounters';
import { COMPANIONS } from '../../src/content/companions';
import { DEFAULT_AVATAR, type GameState } from '../../src/core/state';
import { enterNode, finishBattle } from '../../src/run/flow';
import { MAX_COMPANIONS, applyBattleHp, recruit } from '../../src/run/party';
import { restHeal, startRun } from '../../src/run/run';

const fresh = () => startRun({ name: 'T', race: 'goblin', avatar: DEFAULT_AVATAR, seed: 5, now: 0 });
const withTwo = () => recruit(recruit(fresh(), 'tamsin'), 'brann');

describe('party', () => {
  it('ships at least three companions with different races', () => {
    const races = new Set(Object.values(COMPANIONS).map((c) => c.race));
    expect(Object.keys(COMPANIONS).length).toBeGreaterThanOrEqual(3);
    expect(races.size).toBeGreaterThanOrEqual(3);
  });

  it('recruits at full health, at most two, never twice', () => {
    const s = withTwo();
    expect(s.party.map((c) => c.id)).toEqual(['tamsin', 'brann']);
    expect(s.party[0]).toEqual({ id: 'tamsin', hp: 16, maxHp: 16 });
    expect(recruit(s, 'pip').party).toHaveLength(MAX_COMPANIONS);
    expect(recruit(recruit(fresh(), 'pip'), 'pip').party).toHaveLength(1);
  });

  it('carries HP out of a battle and removes fallen companions', () => {
    const { state, fallen } = applyBattleHp(withTwo(), { player: 5, 'companion:tamsin': 3, 'companion:brann': 0 });
    expect(state.party).toEqual([{ id: 'tamsin', hp: 3, maxHp: 16 }]);
    expect(fallen).toEqual(['brann']);
  });

  it('resting heals companions by 30% too', () => {
    const s = { ...withTwo(), party: withTwo().party.map((c) => ({ ...c, hp: 1 })) };
    expect(restHeal(s).party.map((c) => c.hp)).toEqual([1 + Math.ceil(16 * 0.3), 1 + Math.ceil(28 * 0.3)]);
  });

  it.each(Object.keys(ENCOUNTERS))('%s: companions stand on free tiles next to the player', (id) => {
    const b = buildBattle(ENCOUNTERS[id]!, withTwo(), 'en');
    const tiles = b.units.map((u) => `${u.x},${u.y}`);
    expect(new Set(tiles).size).toBe(tiles.length);
    for (const u of b.units) expect(b.blocked.some(([x, y]) => x === u.x && y === u.y)).toBe(false);
    expect(b.units.filter((u) => u.side === 'player').map((u) => u.id)).toEqual(['player', 'companion:tamsin', 'companion:brann']);
    expect(b.units.find((u) => u.id === 'companion:brann')!.spells).toEqual(['depulso']);
  });

  it('reward screens list companions who fell', () => {
    let s: GameState = withTwo();
    const node = s.map.nodes.find((n) => n.row === 0)!;
    s = enterNode(s, node.row, node.col);
    const won = finishBattle(s, 'won', { player: 9, 'companion:tamsin': 0, 'companion:brann': 20 });
    expect(won.pending).toMatchObject({ type: 'reward', fallen: ['tamsin'] });
    expect(won.party.map((c) => c.id)).toEqual(['brann']);
  });
});
