import { describe, expect, it } from 'vitest';
import { enemyIntents, enemyTurn, planTurn } from '../../src/combat/ai';
import {
  attack,
  averageOf,
  canAttack,
  cast,
  castProblem,
  createBattle,
  currentUnit,
  endTurn,
  maximumOf,
  pathTo,
  reachableTiles,
  spellPreview,
  type BattleState,
  type UnitSpec,
} from '../../src/combat/battle';
import { Rng } from '../../src/core/rng';

const mage: UnitSpec = {
  id: 'mage', name: 'Mage', side: 'player', x: 0, y: 0, maxHp: 20, ac: 12, move: 3, attackBonus: 4,
  damage: '1d6', range: 4, spellAttack: 5, saveDc: 13, willpower: 3, saves: { dex: 0, con: 0, str: 0 },
  spells: ['stupefy', 'impedimenta', 'episkey', 'protego', 'depulso', 'incendio', 'confringo', 'patronus', 'petrificus'],
};
const ally: UnitSpec = { id: 'ally', name: 'Ally', side: 'player', x: 0, y: 1, maxHp: 10, hp: 3, ac: 11, move: 3, attackBonus: 3, damage: '1d6', range: 1 };
const foe: UnitSpec = {
  id: 'foe', name: 'Foe', side: 'enemy', x: 3, y: 0, maxHp: 30, ac: 10, move: 3, attackBonus: 3, damage: '1d6', range: 1,
  saves: { dex: 1, con: 1, str: 1 },
};

const battle = (units: UnitSpec[] = [mage, ally, foe], blocked: [number, number][] = []): BattleState =>
  createBattle({ width: 8, height: 6, blocked, units });
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;

/** Rng whose d20 faces are scripted. */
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

describe('dice maths', () => {
  it('averages and maximums', () => {
    expect(averageOf('1d6')).toBe(3);
    expect(averageOf('2d6+1')).toBe(8);
    expect(maximumOf('2d6')).toBe(12);
    expect(maximumOf('1d8+2')).toBe(10);
  });
});

describe('ordinary spells', () => {
  it('always land without a roll: Stupefy deals average damage, stuns and starts its cooldown', () => {
    const { state, outcome } = cast(battle(), new Rng(1), 'mage', 'stupefy', 'foe');
    expect(outcome).toMatchObject({ landed: true, gamble: false, damage: 3, status: 'stunned' });
    expect(outcome.check).toBeUndefined();
    expect(unit(state, 'foe').hp).toBe(27);
    expect(unit(state, 'mage').cooldowns.stupefy).toBeGreaterThan(0);
  });

  it('a stunned enemy loses its turn and is exposed: +50% damage', () => {
    let s = cast(battle(), new Rng(1), 'mage', 'stupefy', 'foe').state;
    expect(s.log).toContainEqual({ type: 'stunned', unitId: 'foe' });
    // Stun still lasts: next turn for the mage is ally's, then mage again.
    s = { ...s, units: s.units.map((u) => (u.id === 'foe' ? { ...u, statuses: { stunned: 1 } } : u)) };
    const p = spellPreview(s, 'mage', 'incendio', 'foe');
    expect(p.damage).toBe(Math.round(4 * 1.5));
    expect(p.bonuses).toContain('exposed');
  });

  it('heals and wards always work', () => {
    const healed = cast(battle(), new Rng(1), 'mage', 'episkey', 'ally');
    // Episkey 1d8+2 averages 6 (the ally is missing 7).
    expect(healed.outcome.healed).toBe(6);
    const warded = cast(battle(), new Rng(1), 'mage', 'protego', 'ally');
    expect(unit(warded.state, 'ally').statuses.shield).toBe(6);
  });
});

describe('willpower', () => {
  it('spending willpower adds 2 damage per point and is used up', () => {
    const { state, outcome } = cast(battle(), new Rng(1), 'mage', 'incendio', 'foe', 2);
    expect(outcome).toMatchObject({ damage: 4 + 4, empower: 2 });
    expect(outcome.bonuses).toContain('empowered');
    expect(unit(state, 'mage').wp).toBe(1);
  });

  it('cannot spend more than you have', () => {
    expect(() => cast(battle(), new Rng(1), 'mage', 'incendio', 'foe', 4)).toThrow(/willpower/);
  });

  it('recovers one point at the start of your turn, up to the maximum', () => {
    let s = cast(battle([mage, foe]), new Rng(1), 'mage', 'incendio', 'foe', 3).state;
    expect(unit(s, 'mage').wp).toBe(0);
    s = endTurn(s); // foe -> mage
    expect(currentUnit(s).id).toBe('mage');
    expect(unit(s, 'mage').wp).toBe(1);
  });
});

describe('combos', () => {
  it('flanking: an ally next to the target adds 2 damage', () => {
    const s = battle([mage, { ...ally, x: 4, y: 0 }, foe]);
    const p = spellPreview(s, 'mage', 'incendio', 'foe');
    expect(p.damage).toBe(4 + 2);
    expect(p.bonuses).toContain('flank');
  });

  it('a push into a wall deals collision damage', () => {
    const s = battle([mage, { ...foe, x: 2 }], [[3, 0]]);
    const { outcome } = cast(s, new Rng(1), 'mage', 'depulso', 'foe');
    expect(outcome.pushedTo).toEqual([2, 0]);
    expect(outcome.bonuses).toContain('collision');
    expect(outcome.damage).toBe(3 + 2);
  });

  it('a push into another unit hurts both', () => {
    const blocker: UnitSpec = { ...foe, id: 'blocker', x: 3, y: 0 };
    const s = battle([mage, { ...foe, x: 2 }, blocker]);
    const { state, outcome } = cast(s, new Rng(1), 'mage', 'depulso', 'foe');
    expect(outcome.collidedWith).toBe('blocker');
    expect(unit(state, 'blocker').hp).toBe(28);
  });
});

describe('weaknesses and Dementors', () => {
  it('Inferi take double damage from Incendio', () => {
    const s = battle([mage, { ...foe, weakTo: { incendio: 2 } }]);
    const { outcome } = cast(s, new Rng(1), 'mage', 'incendio', 'foe');
    expect(outcome).toMatchObject({ damage: 8, weak: true });
  });

  it('Dementors shrug off everything but the Patronus', () => {
    const dementor: UnitSpec = { ...foe, onlyHurtBy: ['patronus'], weakTo: { patronus: 3 } };
    expect(cast(battle([mage, dementor]), new Rng(1), 'mage', 'incendio', 'foe').outcome.damage).toBe(1);
    expect(cast(battle([mage, dementor]), new Rng(1), 'mage', 'patronus', 'foe').outcome.damage).toBe(9);
  });

  it('a despair aura hurts enemies next to it at the start of their turn', () => {
    let s = battle([mage, { ...foe, x: 1, aura: { damage: 2, range: 1 } }]);
    s = endTurn(endTurn(s));
    expect(unit(s, 'mage').hp).toBe(18);
    expect(s.log).toContainEqual({ type: 'aura', unitId: 'mage', sourceId: 'foe', damage: 2, downed: false });
  });
});

describe('risky spells roll the d20', () => {
  it('Confringo lands at full power when the d20 beats AC', () => {
    // d20 = 10 + 5 = 15 vs AC 10 -> max 2d6 = 12
    const { outcome } = cast(battle(), scripted(10), 'mage', 'confringo', 'foe');
    expect(outcome).toMatchObject({ gamble: true, landed: true, damage: 12 });
    expect(outcome.check?.total).toBe(15);
  });

  it('and does nothing when it misses', () => {
    const { outcome, state } = cast(battle(), scripted(2), 'mage', 'confringo', 'foe');
    expect(outcome).toMatchObject({ landed: false, damage: 0 });
    expect(unit(state, 'foe').hp).toBe(30);
  });

  it('save gambles land when the target fails to resist', () => {
    // target rolls 5 + 1 = 6 vs DC 13 -> petrificus lands, stunned 2
    expect(cast(battle(), scripted(5), 'mage', 'petrificus', 'foe').outcome).toMatchObject({ landed: true, status: 'stunned' });
    expect(cast(battle(), scripted(18), 'mage', 'petrificus', 'foe').outcome.landed).toBe(false);
  });
});

describe('disarm', () => {
  it('disarmed units can neither strike nor cast', () => {
    let s = battle([mage, { ...foe, x: 1, y: 0, spells: ['expelliarmus'], spellAttack: 5 }]);
    s = endTurn(s);
    s = cast(s, new Rng(1), 'foe', 'expelliarmus', 'mage').state;
    expect(currentUnit(s).id).toBe('mage');
    expect(canAttack(s, 'mage', 'foe')).toBe(false);
    expect(castProblem(s, 'mage', 'stupefy', 'foe')).toMatch(/disarmed/);
  });
});

describe('enemy intents', () => {
  it('plan the same thing they then do', () => {
    let s = battle([mage, { ...foe, x: 4, y: 0 }]);
    s = endTurn(s);
    const plan = planTurn(s, 'foe');
    expect(plan.moveTo).toBeDefined();
    expect(plan.action).toMatchObject({ kind: 'strike', targetId: 'mage', damage: 3 });
    const { state } = enemyTurn(s, new Rng(1));
    expect(unit(state, 'mage').hp).toBe(17);
  });

  it('prefer a spell that hits harder than a strike', () => {
    const caster: UnitSpec = { ...foe, x: 3, spells: ['incendio'], spellAttack: 4 };
    const plan = planTurn(battle([mage, caster]), 'foe');
    expect(plan.action).toMatchObject({ kind: 'cast', spellId: 'incendio', targetId: 'mage' });
  });

  it('are listed for every living enemy', () => {
    expect(enemyIntents(battle()).map((p) => p.unitId)).toEqual(['foe']);
  });
});

describe('walking', () => {
  it('finds a path around walls for the walk animation', () => {
    const s = battle([mage, foe], [[1, 0]]);
    expect(pathTo(s, 'mage', 2, 1)).toEqual([[0, 1], [1, 1], [2, 1]]);
    // (2, 0) is 4 steps around the wall: too far for 3 moves.
    expect(pathTo(s, 'mage', 2, 0)).toHaveLength(4);
    expect(reachableTiles(s, 'mage').some(([x, y]) => x === 2 && y === 0)).toBe(false);
  });
});

it('attack ignores the rng entirely', () => {
  expect(() => attack(battle([mage, { ...foe, x: 1 }]), scripted(), 'mage', 'foe')).not.toThrow();
});

describe('steadfast', () => {
  it('a unit that just lost a turn to a stun cannot be stunned again right away', () => {
    let s = cast(battle([mage, foe]), new Rng(1), 'mage', 'stupefy', 'foe').state; // foe stunned and skipped
    expect(unit(s, 'foe').statuses.steadfast).toBe(2);
    s = { ...s, units: s.units.map((u) => (u.id === 'mage' ? { ...u, cooldowns: {} } : u)) };
    const again = cast(s, new Rng(1), 'mage', 'stupefy', 'foe').outcome;
    expect(again.status).toBeUndefined();
    expect(again.bonuses).toContain('steadfast');
  });
});
