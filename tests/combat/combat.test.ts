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
  moveUnit,
  reachableTiles,
  spellPreview,
  wandOf,
  type BattleState,
  type CastOutcome,
  type UnitSpec,
} from '../../src/combat/battle';
import { Rng } from '../../src/core/rng';

const mage: UnitSpec = {
  id: 'mage', name: 'Mage', side: 'player', x: 0, y: 0, maxHp: 20, ac: 12, move: 3, attackBonus: 4,
  damage: '1d6', range: 4, spellAttack: 5, saveDc: 13, willpower: 3, saves: { dex: 0, con: 0, str: 0 },
  spells: ['stupefy', 'impedimenta', 'episkey', 'protego', 'depulso', 'incendio', 'confringo', 'patronus', 'petrificus', 'expelliarmus', 'accio', 'diffindo', 'wingardium', 'rennervate', 'finite', 'silencio', 'incarcerous'],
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

const hit = (o: CastOutcome, id: string) => o.hits.find((h) => h.unitId === id)!;
/** Give the active unit its action, bonus action and spells back (to test several casts in one place). */
const refresh = (s: BattleState, id = 'mage'): BattleState => ({
  ...s,
  units: s.units.map((u) => (u.id === id ? { ...u, acted: false, bonusUsed: false, cooldowns: {} } : u)),
});

describe('dice maths', () => {
  it('averages and maximums', () => {
    expect(averageOf('1d6')).toBe(3);
    expect(averageOf('2d6+1')).toBe(8);
    expect(maximumOf('2d6')).toBe(12);
    expect(maximumOf('1d8+2')).toBe(10);
  });
});

describe('turn economy', () => {
  it('a spell uses the action and the turn goes on', () => {
    const { state } = cast(battle(), new Rng(1), 'mage', 'stupefy', 'foe');
    expect(currentUnit(state).id).toBe('mage');
    expect(unit(state, 'mage')).toMatchObject({ acted: true, bonusUsed: false });
    expect(castProblem(state, 'mage', 'incendio', 'foe')).toMatch(/no action/);
    expect(canAttack(state, 'mage', 'foe')).toBe(false);
  });

  it('bonus-action spells can follow the action in the same turn', () => {
    let s = cast(battle(), new Rng(1), 'mage', 'stupefy', 'foe').state;
    expect(castProblem(s, 'mage', 'episkey', 'ally')).toBeNull();
    s = cast(s, new Rng(1), 'mage', 'episkey', 'ally').state;
    expect(unit(s, 'mage')).toMatchObject({ acted: true, bonusUsed: true });
    expect(castProblem(s, 'mage', 'protego', 'ally')).toMatch(/no bonus/);
  });

  it('movement can be split around the action', () => {
    let s = moveUnit(battle(), 'mage', 1, 0);
    s = cast(s, new Rng(1), 'mage', 'stupefy', 'foe').state;
    s = moveUnit(s, 'mage', 1, 2);
    expect(unit(s, 'mage')).toMatchObject({ x: 1, y: 2, moveLeft: 0 });
  });

  it('a new turn gives everything back', () => {
    let s = cast(battle([mage, foe]), new Rng(1), 'mage', 'incendio', 'foe').state;
    s = endTurn(endTurn(s));
    expect(unit(s, 'mage')).toMatchObject({ acted: false, bonusUsed: false, moveLeft: 3 });
  });
});

describe('ordinary spells', () => {
  it('Stupefy does no harm by itself, stuns and starts its cooldown', () => {
    const { state, outcome } = cast(battle(), new Rng(1), 'mage', 'stupefy', 'foe');
    expect(outcome).toMatchObject({ landed: true, gamble: false, damage: 0 });
    expect(hit(outcome, 'foe').statuses).toEqual(['stunned']);
    expect(outcome.check).toBeUndefined();
    expect(unit(state, 'foe').hp).toBe(30);
    expect(unit(state, 'mage').cooldowns.stupefy).toBeGreaterThan(0);
  });

  it('a stunned enemy loses its turn and is exposed: +50% damage', () => {
    let s = cast(battle([mage, foe]), new Rng(1), 'mage', 'stupefy', 'foe').state;
    s = endTurn(s);
    expect(s.log).toContainEqual({ type: 'stunned', unitId: 'foe' });
    expect(currentUnit(s).id).toBe('mage');
    s = { ...s, units: s.units.map((u) => (u.id === 'foe' ? { ...u, statuses: { stunned: 1 } } : u)) };
    const p = spellPreview(s, 'mage', 'incendio', 'foe');
    expect(p.damage).toBe(Math.round(2 * 1.5));
    expect(p.bonuses).toContain('exposed');
  });

  it('heals and wards always work', () => {
    const healed = cast(battle(), new Rng(1), 'mage', 'episkey', 'ally');
    // Episkey mends 4, but never above half health: the ally (3/10) only gets to 5.
    expect(healed.outcome.healed).toBe(2);
    const warded = cast(battle(), new Rng(1), 'mage', 'protego', 'ally');
    expect(unit(warded.state, 'ally').statuses).toEqual({ reflecting: 1 });
  });
});

describe('every spell has its own rule', () => {
  it('Expelliarmus always hurts, and on a lucky hit sends the wand 2 tiles away', () => {
    // chance roll 40 or less: the wand flies.
    const wizard: UnitSpec = { ...foe, spells: ['stupefy'] };
    const { state, outcome } = cast(battle([mage, ally, wizard]), scripted(30), 'mage', 'expelliarmus', 'foe');
    expect(hit(outcome, 'foe')).toMatchObject({ damage: 2, wandTo: [5, 0] });
    expect(unit(state, 'foe').statuses.disarmed).toBe(2);
    expect(wandOf(state, 'foe')).toEqual([5, 0]);
    const missed = cast(battle([mage, ally, wizard]), scripted(90), 'mage', 'expelliarmus', 'foe').outcome;
    expect(hit(missed, 'foe')).toMatchObject({ damage: 2 });
    expect(hit(missed, 'foe').wandTo).toBeUndefined();
  });

  it('a disarmed unit cannot cast, only punches in melee, until it picks its wand up', () => {
    const duelist: UnitSpec = { ...foe, range: 4, spells: ['stupefy'] };
    let s = cast(battle([mage, duelist]), scripted(1), 'mage', 'expelliarmus', 'foe').state;
    s = endTurn(s);
    expect(currentUnit(s).id).toBe('foe');
    expect(castProblem(s, 'foe', 'stupefy', 'mage')).toMatch(/disarmed/);
    expect(canAttack(s, 'foe', 'mage')).toBe(false); // the mage is 3 tiles away and punches are melee
    s = moveUnit(s, 'foe', 5, 0);
    expect(unit(s, 'foe').statuses.disarmed).toBeUndefined();
    expect(wandOf(s, 'foe')).toBeUndefined();
  });

  it('a lost wand flies back after two of its owner\'s turns', () => {
    let s = cast(battle([mage, { ...foe, spells: ['stupefy'] }]), scripted(1), 'mage', 'expelliarmus', 'foe').state;
    s = endTurn(s); // foe: 1 turn left
    s = endTurn(endTurn(s)); // mage, then foe again: wand comes back
    expect(s.log).toContainEqual({ type: 'wandBack', unitId: 'foe' });
    expect(unit(s, 'foe').statuses.disarmed).toBeUndefined();
  });

  it('Protego turns the next enemy spell back on its caster', () => {
    const caster: UnitSpec = { ...foe, spells: ['stupefy'], range: 4 };
    let s = cast(battle([mage, caster]), new Rng(1), 'mage', 'protego', 'mage').state;
    s = endTurn(s);
    const { state, outcome } = cast(s, new Rng(1), 'foe', 'stupefy', 'mage');
    expect(outcome.reflected).toBe(true);
    expect(hit(outcome, 'foe').statuses).toContain('stunned');
    expect(unit(state, 'mage').hp).toBe(20);
  });

  it('Petrificus turns the target to stone: it loses turns but takes half damage', () => {
    let s = cast(battle(), scripted(2), 'mage', 'petrificus', 'foe').state;
    expect(unit(s, 'foe').statuses.petrified).toBe(2);
    s = refresh(s);
    expect(spellPreview(s, 'mage', 'incendio', 'foe').damage).toBe(1);
  });

  it('Confringo blasts everyone around the target, friends included', () => {
    const near: UnitSpec = { ...ally, id: 'near', x: 3, y: 1, hp: 10 };
    const { outcome } = cast(battle([mage, near, foe]), scripted(15), 'mage', 'confringo', 'foe');
    expect(outcome.hits.map((h) => h.unitId).sort()).toEqual(['foe', 'near']);
  });

  it('Diffindo breaks armour: everything after hits 2 harder', () => {
    const s = refresh(cast(battle(), new Rng(1), 'mage', 'diffindo', 'foe').state);
    expect(spellPreview(s, 'mage', 'incendio', 'foe').bonuses).toContain('sundered');
  });

  it('Wingardium Leviosa hits much harder next to a rock', () => {
    const middle: UnitSpec = { ...foe, x: 3, y: 2 };
    const open = spellPreview(battle([mage, middle]), 'mage', 'wingardium', 'foe').damage;
    const rocky = spellPreview(battle([mage, middle], [[4, 2]]), 'mage', 'wingardium', 'foe').damage;
    expect(rocky - open).toBe(5);
  });

  it('Accio is a bonus action that drags the target closer', () => {
    const { state, outcome } = cast(battle([mage, foe]), new Rng(1), 'mage', 'accio', 'foe');
    expect(hit(outcome, 'foe').movedTo).toEqual([1, 0]);
    expect(unit(state, 'mage').bonusUsed).toBe(true);
  });

  it('Incarcerous binds: no walking, but casting still works', () => {
    const caster: UnitSpec = { ...foe, spells: ['stupefy'], range: 4 };
    let s = cast(battle([mage, caster]), scripted(2), 'mage', 'incarcerous', 'foe').state;
    s = endTurn(s);
    expect(unit(s, 'foe').moveLeft).toBe(0);
    expect(castProblem(s, 'foe', 'stupefy', 'mage')).toBeNull();
  });

  it('Silencio stops spells but not strikes', () => {
    const caster: UnitSpec = { ...foe, x: 1, spells: ['stupefy'] };
    let s = cast(battle([mage, caster]), scripted(2), 'mage', 'silencio', 'foe').state;
    s = endTurn(s);
    expect(castProblem(s, 'foe', 'stupefy', 'mage')).toMatch(/silenced/);
    expect(canAttack(s, 'foe', 'mage')).toBe(true);
  });

  it('Finite Incantatem clears jinxes off an ally', () => {
    let s = battle();
    s = { ...s, units: s.units.map((u) => (u.id === 'ally' ? { ...u, statuses: { bound: 2, burning: 2, shield: 3 } } : u)) };
    s = cast(s, new Rng(1), 'mage', 'finite', 'ally').state;
    expect(unit(s, 'ally').statuses).toEqual({ shield: 3 });
  });

  it('Rennervate brings a fallen ally back', () => {
    let s = battle([mage, { ...ally, x: 1, y: 0 }, foe]);
    s = { ...s, units: s.units.map((u) => (u.id === 'ally' ? { ...u, hp: 0 } : u)) };
    const { state, outcome } = cast(s, new Rng(1), 'mage', 'rennervate', 'ally');
    expect(hit(outcome, 'ally').revived).toBe(true);
    expect(unit(state, 'ally').hp).toBe(6);
  });

  it('Serpensortia conjures a snake on the caster side that fades away', () => {
    const conjurer: UnitSpec = { ...mage, spells: ['serpensortia'] };
    const { state, outcome } = cast(battle([conjurer, foe]), new Rng(1), 'mage', 'serpensortia', 'foe');
    const snake = state.units.find((u) => u.id === outcome.summoned)!;
    expect(snake).toMatchObject({ side: 'player', lifetime: 3 });
  });

  it('Padfoot: Sirius runs faster and bites, but cannot cast', () => {
    const sirius: UnitSpec = { ...mage, spells: ['animagus', 'stupefy'] };
    let s = cast(battle([sirius, foe]), new Rng(1), 'mage', 'animagus', 'mage').state;
    expect(castProblem(s, 'mage', 'stupefy', 'foe')).toMatch(/animal/);
    s = endTurn(endTurn(s));
    expect(unit(s, 'mage').moveLeft).toBe(5);
  });

  it('a disguised unit cannot be targeted by enemies', () => {
    const tonks: UnitSpec = { ...mage, spells: ['metamorph'] };
    const caster: UnitSpec = { ...foe, x: 1, spells: ['stupefy'] };
    let s = cast(battle([tonks, caster]), new Rng(1), 'mage', 'metamorph', 'mage').state;
    s = endTurn(s);
    expect(canAttack(s, 'foe', 'mage')).toBe(false);
    expect(castProblem(s, 'foe', 'stupefy', 'mage')).toMatch(/cannot be seen/);
  });
});

describe('willpower', () => {
  it('spending willpower adds 2 damage per point and is used up', () => {
    const { state, outcome } = cast(battle(), new Rng(1), 'mage', 'incendio', 'foe', 2);
    expect(outcome).toMatchObject({ damage: 2 + 4, empower: 2 });
    expect(unit(state, 'mage').wp).toBe(1);
  });

  it('cannot spend more than you have', () => {
    expect(() => cast(battle(), new Rng(1), 'mage', 'incendio', 'foe', 4)).toThrow(/willpower/);
  });

  it('recovers one point at the start of your turn, up to the maximum', () => {
    let s = cast(battle([mage, foe]), new Rng(1), 'mage', 'incendio', 'foe', 3).state;
    expect(unit(s, 'mage').wp).toBe(0);
    s = endTurn(endTurn(s)); // foe, then mage
    expect(currentUnit(s).id).toBe('mage');
    expect(unit(s, 'mage').wp).toBe(1);
  });
});

describe('combos', () => {
  it('flanking: an ally next to the target adds 2 damage', () => {
    const s = battle([mage, { ...ally, x: 4, y: 0 }, foe]);
    const p = spellPreview(s, 'mage', 'incendio', 'foe');
    expect(p.damage).toBe(2 + 2);
    expect(p.bonuses).toContain('flank');
  });

  it('Depulso into a wall slams for 3', () => {
    const s = battle([mage, { ...foe, x: 2 }], [[3, 0]]);
    const { outcome } = cast(s, new Rng(1), 'mage', 'depulso', 'foe');
    expect(hit(outcome, 'foe').bonuses).toContain('collision');
    expect(outcome.damage).toBe(2 + 3);
  });

  it('a push into another unit hurts both', () => {
    const blocker: UnitSpec = { ...foe, id: 'blocker', x: 3, y: 0 };
    const s = battle([mage, { ...foe, x: 2 }, blocker]);
    const { state, outcome } = cast(s, new Rng(1), 'mage', 'depulso', 'foe');
    expect(hit(outcome, 'foe').collidedWith).toBe('blocker');
    expect(unit(state, 'blocker').hp).toBe(27);
  });
});

describe('weaknesses and Dementors', () => {
  it('Inferi take double damage from Incendio', () => {
    const s = battle([mage, { ...foe, weakTo: { incendio: 2 } }]);
    const { outcome } = cast(s, new Rng(1), 'mage', 'incendio', 'foe');
    expect(outcome.damage).toBe(4);
    expect(hit(outcome, 'foe').bonuses).toContain('weak');
  });

  it('Dementors shrug off everything but the Patronus', () => {
    const dementor: UnitSpec = { ...foe, onlyHurtBy: ['patronus'], weakTo: { patronus: 3 } };
    expect(cast(battle([mage, dementor]), new Rng(1), 'mage', 'incendio', 'foe').outcome.damage).toBe(1);
    expect(cast(battle([mage, dementor]), new Rng(1), 'mage', 'patronus', 'foe').outcome.damage).toBeGreaterThan(9);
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

  it('and misses the target, ricocheting into someone near the caster', () => {
    const { outcome, state } = cast(battle(), scripted(2, 0), 'mage', 'confringo', 'foe');
    expect(outcome).toMatchObject({ landed: false, damage: 0 });
    expect(unit(state, 'foe').hp).toBe(30);
    expect(outcome.stray).toEqual({ unitId: 'ally', damage: 7, downed: true });
  });

  it('save gambles land when the target fails to resist', () => {
    expect(cast(battle(), scripted(5), 'mage', 'petrificus', 'foe').outcome.landed).toBe(true);
    expect(cast(battle(), scripted(18), 'mage', 'petrificus', 'foe').outcome.landed).toBe(false);
  });
});

describe('enemy AI', () => {
  it('plans a strike and then carries it out', () => {
    let s = battle([mage, { ...foe, x: 4, y: 0 }]);
    s = endTurn(s);
    const plan = planTurn(s, 'foe');
    expect(plan.moveTo).toBeDefined();
    expect(plan.action).toMatchObject({ kind: 'strike', targetId: 'mage', damage: 3 });
    const { state } = enemyTurn(s, new Rng(1));
    expect(unit(state, 'mage').hp).toBe(17);
    expect(currentUnit(state).id).toBe('mage');
  });

  it('prefers a spell that hits harder than a strike', () => {
    const caster: UnitSpec = { ...foe, x: 3, spells: ['incendio'], spellAttack: 4 };
    const plan = planTurn(battle([mage, caster]), 'foe');
    expect(plan.action).toMatchObject({ kind: 'cast', spellId: 'incendio', targetId: 'mage' });
  });

  it('walks back to its wand when disarmed', () => {
    let s = cast(battle([mage, { ...foe, spells: ['stupefy'], range: 4 }]), scripted(1), 'mage', 'expelliarmus', 'foe').state;
    s = endTurn(s);
    const { events } = enemyTurn(s, new Rng(1));
    expect(events[0]).toMatchObject({ type: 'move', unitId: 'foe', x: 5, y: 0 });
  });

  it('lists intents for every living enemy', () => {
    expect(enemyIntents(battle()).map((p) => p.unitId)).toEqual(['foe']);
  });
});

describe('walking', () => {
  it('finds a path around walls for the walk animation', () => {
    const s = battle([mage, foe], [[1, 0]]);
    expect(pathTo(s, 'mage', 2, 1)).toEqual([[0, 1], [1, 1], [2, 1]]);
    expect(pathTo(s, 'mage', 2, 0)).toHaveLength(4);
    expect(reachableTiles(s, 'mage').some(([x, y]) => x === 2 && y === 0)).toBe(false);
  });
});

it('attack ignores the rng entirely', () => {
  expect(() => attack(battle([mage, { ...foe, x: 1 }]), scripted(), 'mage', 'foe')).not.toThrow();
});

describe('steadfast', () => {
  it('a unit that just lost a turn to a stun cannot be stunned again right away', () => {
    let s = cast(battle([mage, foe]), new Rng(1), 'mage', 'stupefy', 'foe').state;
    s = endTurn(s); // foe stunned and skipped
    expect(unit(s, 'foe').statuses.steadfast).toBe(2);
    s = refresh(s);
    const again = hit(cast(s, new Rng(1), 'mage', 'stupefy', 'foe').outcome, 'foe');
    expect(again.statuses).toEqual([]);
    expect(again.bonuses).toContain('steadfast');
  });
});
