import { describe, expect, it } from 'vitest';
import { ENCOUNTERS, buildBattle, knowsBossFlag } from '../../src/combat/encounters';
import { cast, createBattle, type UnitSpec } from '../../src/combat/battle';
import { useItem } from '../../src/combat/items';
import { Rng } from '../../src/core/rng';
import { DEFAULT_LOOK, changeAbility, type GameState } from '../../src/core/state';
import { chooseEvent } from '../../src/run/events';
import { BOSS_NEWS_ROW, prophetFor, readProphet } from '../../src/run/prophet';
import { price, startRun, useItemOnMap } from '../../src/run/run';

const run = (seed = 1): GameState => startRun({ name: 'T', race: 'human_wizard', look: DEFAULT_LOOK, seed, now: 0 });

describe('acts and bosses', () => {
  it('each act picks its boss from its own pool, in story order', () => {
    const bosses = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => run(seed).boss));
    for (const id of bosses) expect(ENCOUNTERS[id]!.acts).toEqual([1]);
    expect(bosses.size).toBeGreaterThan(1);
  });

  it('act two events only turn up in act two', () => {
    const rng = new Rng(3);
    for (let i = 0; i < 100; i++) expect(chooseEvent(run(), rng, 5)!.id).not.toBe('slughorn_party');
    const later = { ...run(), act: 2 };
    const seen = new Set(Array.from({ length: 200 }, () => chooseEvent(later, rng, 5)!.id));
    expect(seen.has('slughorn_party')).toBe(true);
    expect(seen.has('dumbledores_army')).toBe(false);
  });
});

describe('the Daily Prophet', () => {
  it('row 7 names the boss, and reading it makes the boss weak to one spell', () => {
    const s = { ...run(), position: { row: BOSS_NEWS_ROW, col: 3 } };
    const news = prophetFor(s)!;
    expect(news.effect).toEqual({ type: 'boss', encounter: s.boss });
    const read = readProphet(s, news);
    expect(read.flags[knowsBossFlag(s.boss)]).toBe(true);
    const def = ENCOUNTERS[s.boss]!;
    const boss = buildBattle(def, read, 'en').units.find((u) => u.id === def.enemies[0]!.id)!;
    expect(boss.weakTo?.[def.weakness!]).toBeGreaterThanOrEqual(2);
  });

  it('price news changes what shops charge', () => {
    const s = run();
    expect(price({ ...s, flags: { prophet_prices: 15 } }, 100)).toBeGreaterThan(price(s, 100));
  });
});

describe('abilities', () => {
  it('Constitution moves max health, and Charisma lowers prices', () => {
    const s = run();
    expect(changeAbility(changeAbility(s, 'con', 1), 'con', 1).maxHp).toBe(s.maxHp + 2);
    expect(price(changeAbility(changeAbility(s, 'cha', 1), 'cha', 1), 100)).toBeLessThan(price(s, 100));
  });
});

describe('items', () => {
  const hero: UnitSpec = { id: 'hero', name: 'Hero', side: 'player', x: 0, y: 0, maxHp: 20, hp: 5, ac: 12, move: 3, attackBonus: 3, damage: '1d6', range: 4, spells: ['confringo'], spellAttack: 0 };
  const foe: UnitSpec = { id: 'foe', name: 'Foe', side: 'enemy', x: 1, y: 0, maxHp: 30, ac: 25, move: 3, attackBonus: 3, damage: '1d6', range: 1 };

  it('a Wiggenweld potion heals as a bonus action and is used up', () => {
    const b = createBattle({ width: 6, height: 4, blocked: [], units: [hero, foe], items: { wiggenweld: 1 } });
    const { state, outcome } = useItem(b, new Rng(1), 'hero', 'wiggenweld');
    expect(outcome.hits[0]!.healed).toBe(10);
    expect(state.items.wiggenweld).toBe(0);
    expect(state.units[0]!.bonusUsed).toBe(true);
    expect(() => useItem(state, new Rng(1), 'hero', 'wiggenweld')).toThrow();
  });

  it('Felix Felicis turns the next risky roll into a natural 20', () => {
    let b = createBattle({ width: 6, height: 4, blocked: [], units: [hero, foe], items: { felix: 1 } });
    b = useItem(b, new Rng(1), 'hero', 'felix').state;
    const { outcome } = cast(b, new Rng(1), 'hero', 'confringo', 'foe');
    expect(outcome.check?.natural).toBe(20);
    expect(outcome.landed).toBe(true);
  });

  it('potions can be drunk on the road', () => {
    const s = { ...run(), hp: 3 };
    expect(useItemOnMap(s, 'wiggenweld')).toMatchObject({ hp: 13, items: {} });
  });
});
