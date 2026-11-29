import { AMBUSH_INITIATIVE } from '../../src/combat/battle';
import { describe, expect, it } from 'vitest';
import { createBattle, currentUnit, endTurn, finalDamage, type UnitSpec } from '../../src/combat/battle';
import { ENCOUNTERS, REINFORCE_ROUND, buildBattle } from '../../src/combat/encounters';
import { DEFAULT_LOOK, type GameState } from '../../src/core/state';
import { startRun } from '../../src/run/run';

const hero: UnitSpec = { id: 'hero', name: 'Hero', side: 'player', x: 0, y: 0, maxHp: 30, ac: 12, move: 3, attackBonus: 3, damage: '1d6', range: 4, willpower: 3 };
const foe: UnitSpec = { id: 'foe', name: 'Foe', side: 'enemy', x: 5, y: 0, maxHp: 30, ac: 12, move: 3, attackBonus: 3, damage: '1d6', range: 1 };
const run = (act: number): GameState => ({ ...startRun({ name: 'T', race: 'human_wizard', look: DEFAULT_LOOK, seed: 4, now: 0 }), act });

describe('act two plays differently', () => {
  it('ambushes: the enemy moves first, and fights are bigger with help on the way', () => {
    const def = ENCOUNTERS.death_eater_patrol!;
    const early = buildBattle(def, run(1), 'en');
    const late = buildBattle(def, run(2), 'en');
    // Same dice, but ambushers add 5 to initiative.
    const lead = def.enemies[0]!.id;
    expect(late.units.find((u) => u.id === lead)!.initiative).toBe(early.units.find((u) => u.id === lead)!.initiative + AMBUSH_INITIATIVE);
    expect(late.units.filter((u) => u.side === 'enemy').length).toBe(early.units.filter((u) => u.side === 'enemy').length + 1);
    expect(late.reinforcements[0]!.round).toBe(REINFORCE_ROUND);
    const tiles = late.units.map((u) => `${u.x},${u.y}`);
    expect(new Set(tiles).size).toBe(tiles.length);
  });

  it('wand-carrying foes get Protego and fight cunningly', () => {
    const late = buildBattle(ENCOUNTERS.death_eater_patrol!, run(2), 'en');
    for (const u of late.units.filter((v) => v.side === 'enemy')) {
      expect(u.cunning).toBe(true);
      expect(u.spells).toContain('protego');
    }
  });

  it('reinforcements Apparate when their round begins', () => {
    let s = createBattle({ width: 6, height: 4, blocked: [], units: [hero, foe], reinforcements: [{ round: 2, units: [{ ...foe, id: 'late', x: 5, y: 2 }] }] });
    s = endTurn(endTurn(s)); // hero -> foe -> hero, round 2
    expect(s.units.some((u) => u.id === 'late')).toBe(true);
    expect(s.log).toContainEqual({ type: 'arrive', unitId: 'late' });
  });

  it('the Dark Mark burns the party every round, and gloom slows willpower', () => {
    let s = createBattle({ width: 6, height: 4, blocked: [], units: [hero, foe], hazard: 2, gloom: true });
    s = { ...s, units: s.units.map((u) => (u.id === 'hero' ? { ...u, wp: 0 } : u)) };
    s = endTurn(endTurn(s));
    const h = s.units.find((u) => u.id === 'hero')!;
    expect(h.hp).toBe(28);
    // Round 2 is an even round: willpower comes back.
    expect(h.wp).toBe(1);
    s = endTurn(endTurn(s));
    expect(s.units.find((u) => u.id === 'hero')!.wp).toBe(1);
  });

  it('a boss at half health shakes off jinxes, rages and calls followers', () => {
    const boss: UnitSpec = { ...foe, id: 'boss', phaseAdds: [{ ...foe, id: 'add', x: 4, y: 1 }] };
    let s = createBattle({ width: 6, height: 4, blocked: [], units: [hero, boss] });
    s = { ...s, units: s.units.map((u) => (u.id === 'boss' ? { ...u, hp: 14, statuses: { stunned: 1 } } : u)) };
    s = endTurn(s);
    const b = s.units.find((u) => u.id === 'boss')!;
    expect(currentUnit(s).id).toBe('boss');
    expect(b.statuses).toMatchObject({ enraged: 99, steadfast: 2 });
    expect(b.statuses.stunned).toBeUndefined();
    expect(s.units.some((u) => u.id === 'add')).toBe(true);
    expect(finalDamage(s, b, s.units[0]!, 3, null).bonuses).toContain('enraged');
  });

  it('act-two bosses get a second phase; act-one bosses do not', () => {
    const late = { ...run(2), boss: 'carrows_tower' };
    const b = buildBattle(ENCOUNTERS.carrows_tower!, late, 'en');
    expect(b.units.find((u) => u.id === 'amycus')!.phaseAdds).toHaveLength(2);
    expect(b.hazard).toBe(2);
    const a1 = buildBattle(ENCOUNTERS.bellatrix!, run(1), 'en');
    expect(a1.units.find((u) => u.id === 'bellatrix')!.phaseAdds).toBeUndefined();
  });
});

describe('who comes to help', () => {
  it('summons the weakest follower, not another named villain', () => {
    const b = buildBattle(ENCOUNTERS.carrows_tower!, { ...run(2), boss: 'carrows_tower' }, 'en');
    const adds = b.units.find((u) => u.id === 'amycus')!.phaseAdds!;
    expect(adds.every((u) => u.id.startsWith('boss_de_c'))).toBe(true);
  });
});
