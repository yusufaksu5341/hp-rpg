import { claimLevelUp } from '../../src/run/progress';
import { ENCOUNTERS } from '../../src/combat/encounters';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK, type GameState, type MapNode } from '../../src/core/state';
import { claimReward, enterNode, finishBattle, leaveStep, restChoice, shopBuy, shopPrice, startOrigin } from '../../src/run/flow';
import { startRun } from '../../src/run/run';

const fresh = (seed = 2) => startRun({ name: 'T', race: 'human_wizard', look: DEFAULT_LOOK, seed, now: 0 });

/** Put the player right before a node of the given kind (rewriting the map node if needed). */
function at(kind: MapNode['kind'], row = 6): GameState {
  const s = fresh();
  const node = s.map.nodes.find((n) => n.row === row)!;
  const map = { ...s.map, nodes: s.map.nodes.map((n) => (n === node ? { ...n, kind } : n)) };
  const parent = map.nodes.find((n) => n.row === row - 1 && n.next.includes(node.col))!;
  return enterNode({ ...s, map, position: { row: parent.row, col: parent.col } }, node.row, node.col);
}

describe('run flow', () => {
  it('starts with the race origin event', () => {
    expect(startOrigin(fresh()).pending).toEqual({ type: 'event', eventId: 'origin_human_wizard', origin: true });
  });

  it('entering a battle node picks an encounter; you cannot wander off mid-step', () => {
    const s = at('battle');
    expect(s.pending).toMatchObject({ type: 'battle', tier: 'battle' });
    expect(() => enterNode(s, 7, 0)).toThrow(/current step/);
  });

  it('ordinary fights only sometimes leave two spellbooks; elites leave two, bosses three', () => {
    const plain = finishBattle(at('battle'), 'won', { player: 12 });
    expect(plain.hp).toBe(12 + Math.ceil(plain.maxHp * 0.15));
    expect(plain.xp).toBe(10);
    // Over many seeds about a quarter of ordinary wins offer spells, always two.
    const offers = Array.from({ length: 60 }, (_, i) => finishBattle({ ...at('battle'), rngState: i * 7919 }, 'won', { player: 12 }).pending)
      .map((p) => (p?.type === 'reward' ? p.spells.length : -1));
    expect(offers.every((n) => n === 0 || n === 2)).toBe(true);
    const share = offers.filter((n) => n === 2).length / offers.length;
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThan(0.45);
    const won = finishBattle(at('elite'), 'won', { player: 12 });
    const p = won.pending;
    expect(p?.type).toBe('reward');
    if (p?.type !== 'reward') return;
    expect(p.spells).toHaveLength(2);
    const claimed = claimReward(won, p.spells[0]!);
    expect(claimed.spells).toContain(p.spells[0]);
    expect(claimed.galleons).toBe(won.galleons + p.gold);
    // 25 XP from an elite is enough for level 2: pick an ability, gain health.
    expect(claimed.pending).toEqual({ type: 'levelup', level: 2 });
    const leveled = claimLevelUp(claimed, 'dex');
    expect(leveled.player.level).toBe(2);
    expect(leveled.player.abilities.dex).toBe(claimed.player.abilities.dex + 1);
    expect(leveled.maxHp).toBeGreaterThan(claimed.maxHp);
    expect(leveled.pending).toBeUndefined();
    expect(() => claimReward(claimed, null)).toThrow();
  });

  it('rewards are fixed once rolled (reloading cannot reroll them)', () => {
    const s = at('elite');
    expect(finishBattle(s, 'won', { player: 10 }).pending).toEqual(finishBattle(s, 'won', { player: 10 }).pending);
    expect(finishBattle(s, 'won', { player: 10 }).pending).toMatchObject({ tier: 'elite' });
  });

  it('losing ends the run; the first boss opens act two, the second wins the run', () => {
    expect(finishBattle(at('battle'), 'lost', { player: 0 }).status).toBe('dead');
    const first = at('boss');
    expect(first.pending).toMatchObject({ type: 'battle', encounterId: first.boss });
    const act2 = claimReward(finishBattle(first, 'won', { player: 5 }), null);
    expect(act2).toMatchObject({ status: 'active', act: 2, position: null });
    expect(ENCOUNTERS[act2.boss]!.acts).toEqual([2]);
    const last = claimReward(finishBattle({ ...first, act: 2 }, 'won', { player: 5 }), null);
    expect(last.status).toBe('won');
  });

  it('rest heals or teaches one of the offered spells', () => {
    const s = { ...at('rest'), hp: 1 };
    expect(restChoice(s, 'heal').hp).toBeGreaterThan(1);
    const p = s.pending!;
    if (p.type !== 'rest') throw new Error('expected rest');
    expect(restChoice(s, { spell: p.spells[0]! }).spells).toContain(p.spells[0]);
    expect(() => restChoice(s, { spell: 'not-offered' })).toThrow();
  });

  it('shops charge, refuse when broke, and do not sell the same spell twice', () => {
    const s = { ...at('shop'), galleons: 500, hp: 5 };
    const p = s.pending!;
    if (p.type !== 'shop') throw new Error('expected shop');
    const item = { spell: p.spells[0]! };
    const bought = shopBuy(s, item);
    expect(bought.galleons).toBe(500 - shopPrice(s, item));
    expect(() => shopBuy(bought, item)).toThrow(/sold/);
    const potion = { item: p.items![0]! };
    const withPotion = shopBuy(bought, potion);
    expect(withPotion.items[potion.item]).toBe((bought.items[potion.item] ?? 0) + 1);
    // Consumables never sell out.
    expect(shopBuy(withPotion, potion).items[potion.item]).toBe((bought.items[potion.item] ?? 0) + 2);
    expect(() => shopBuy({ ...s, galleons: 0 }, potion)).toThrow(/Galleons/);
    expect(leaveStep(bought).pending).toBeUndefined();
  });

  it('treasure grants its boon when you leave', () => {
    const s = at('treasure', 5);
    const p = s.pending!;
    if (p.type !== 'treasure') throw new Error('expected treasure');
    expect(leaveStep(s).boons).toContain(p.boon);
  });

  it('event nodes mark the event as seen so it does not repeat this run', () => {
    const s = at('event', 3);
    const p = s.pending!;
    if (p.type !== 'event') throw new Error('expected event');
    expect(s.flags[`seen:${p.eventId}`]).toBe(true);
  });
});
