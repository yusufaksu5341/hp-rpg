import { describe, expect, it } from 'vitest';
import { enemyTurn } from '../../src/combat/ai';
import {
  attack,
  canAttack,
  cast,
  castProblem,
  createBattle,
  endTurn,
  spellPreview,
  type BattleState,
  type UnitSpec,
} from '../../src/combat/battle';
import { Rng } from '../../src/core/rng';

const mage: UnitSpec = {
  id: 'mage', name: 'Mage', side: 'player', x: 0, y: 0, maxHp: 20, ac: 12, move: 3, attackBonus: 4, damage: '1d6', range: 4,
  spellAttack: 30, saveDc: 30, willpower: 3, saves: { dex: 0, con: 0, str: 0, wis: 0 },
  spells: [
    'stupefy', 'glacius', 'incendio', 'sectumsempra', 'episkey', 'vulnera', 'dolohov_curse', 'patronus', 'avada_kedavra',
    'diffindo', 'finite', 'ventus', 'reducto', 'expulso', 'accio', 'oppugno', 'herbivicus', 'levicorpus', 'incarcerous',
    'riddikulus', 'wingardium', 'lumos_maxima', 'expelliarmus',
  ],
};
const ally: UnitSpec = { id: 'ally', name: 'Ally', side: 'player', x: 0, y: 1, maxHp: 20, ac: 11, move: 3, attackBonus: 3, damage: '1d6', range: 1 };
const foe: UnitSpec = {
  id: 'foe', name: 'Foe', side: 'enemy', x: 3, y: 0, maxHp: 30, ac: 10, move: 3, attackBonus: 3, damage: '1d6', range: 1,
  saves: { dex: 0, con: 0, str: 0, wis: 0 }, spells: ['stupefy'],
};

const battle = (units: UnitSpec[] = [mage, ally, foe], blocked: [number, number][] = []): BattleState =>
  createBattle({ width: 8, height: 6, blocked, units });
const unit = (s: BattleState, id: string) => s.units.find((u) => u.id === id)!;
const refresh = (s: BattleState, id = 'mage'): BattleState => ({
  ...s,
  units: s.units.map((u) => (u.id === id ? { ...u, acted: false, bonusUsed: false, cooldowns: {} } : u)),
});
const set = (s: BattleState, id: string, patch: Partial<BattleState['units'][number]>): BattleState => ({
  ...s,
  units: s.units.map((u) => (u.id === id ? { ...u, ...patch } : u)),
});
/** Rng whose rolls are scripted, then a fixed seed. */
function scripted(...faces: number[]): Rng {
  const rng = new Rng(9);
  const base = rng.int.bind(rng);
  let i = 0;
  rng.int = (a: number, b: number) => (i < faces.length ? faces[i++]! : base(a, b));
  return rng;
}

describe('Stupefy', () => {
  it('any hit wakes the stunned, for 50% more', () => {
    let s = cast(battle(), new Rng(1), 'mage', 'stupefy', 'foe').state;
    s = refresh(s);
    const r = cast(s, new Rng(1), 'mage', 'incendio', 'foe');
    expect(r.outcome.hits[0]!.bonuses).toContain('exposed');
    expect(unit(r.state, 'foe').statuses.stunned).toBeUndefined();
  });

  it('giants need two Stunners in the same round', () => {
    const giant = { ...foe, size: 1.4 };
    let s = cast(battle([mage, { ...ally, x: 1, spells: ['stupefy'] }, giant]), new Rng(1), 'mage', 'stupefy', 'foe').state;
    expect(unit(s, 'foe').statuses.stunned).toBeUndefined();
    expect(unit(s, 'foe').statuses.slowed).toBe(1);
    s = endTurn(s);
    s = cast(s, new Rng(1), 'ally', 'stupefy', 'foe').state;
    expect(unit(s, 'foe').statuses.stunned).toBe(1);
  });
});

describe('ice, fire and roots', () => {
  it('Glacius freezes; the next hit shatters for 4 more; fire thaws', () => {
    let s = cast(battle(), new Rng(1), 'mage', 'glacius', 'foe').state;
    expect(unit(s, 'foe').statuses.frozen).toBe(2);
    s = refresh(s);
    expect(spellPreview(s, 'mage', 'oppugno', 'foe').bonuses).toContain('shatter');
    s = cast(s, new Rng(1), 'mage', 'incendio', 'foe').state;
    expect(unit(s, 'foe').statuses.frozen).toBeUndefined();
    expect(unit(s, 'foe').statuses.burning).toBe(3);
  });

  it("Herbivicus roots hold, and casting while held tightens them", () => {
    let s = cast(battle(), new Rng(1), 'mage', 'herbivicus', 'foe').state;
    expect(unit(s, 'foe').statuses.rooted).toBe(2);
    s = endTurn(endTurn(s));
    expect(unit(s, 'foe').moveLeft).toBe(0);
    s = cast(set(s, 'foe', { x: 1, y: 0 }), new Rng(1), 'foe', 'stupefy', 'mage').state;
    expect(unit(s, 'foe').statuses.rooted).toBe(3);
  });
});

describe('curses that linger', () => {
  it('a Sectumsempra wound bleeds every turn and only Vulnera Sanentur closes it', () => {
    let s = cast(battle(), new Rng(1), 'mage', 'sectumsempra', 'foe').state;
    expect(unit(s, 'foe').statuses.cursed).toBeGreaterThan(0);
    const hp = unit(s, 'foe').hp;
    s = endTurn(endTurn(s));
    expect(s.log).toContainEqual({ type: 'cursed', unitId: 'foe', damage: 3, downed: false });
    expect(unit(s, 'foe').hp).toBe(hp - 3);
    // Episkey cannot close it; Vulnera can.
    let w = set(battle(), 'ally', { statuses: { cursed: 99 }, hp: 4 });
    w = cast(w, new Rng(1), 'mage', 'episkey', 'ally').state;
    expect(unit(w, 'ally').statuses.cursed).toBe(99);
    w = cast(refresh(w), new Rng(1), 'mage', 'vulnera', 'ally').state;
    expect(unit(w, 'ally').statuses.cursed).toBeUndefined();
  });

  it("Dolohov's Curse lowers maximum health for the battle", () => {
    const s = cast(battle(), new Rng(1), 'mage', 'dolohov_curse', 'foe').state;
    expect(unit(s, 'foe').maxHp).toBe(26);
    expect(unit(s, 'foe').statuses.sapped).toBe(4);
  });
});

describe('the Patronus', () => {
  it('only harms Dementors, and wards allies near the caster from fear and despair', () => {
    const human = cast(battle(), new Rng(1), 'mage', 'patronus', 'foe');
    expect(human.outcome.damage).toBe(0);
    expect(unit(human.state, 'ally').statuses.warded).toBe(2);
    const dementor = { ...foe, onlyHurtBy: ['patronus'], weakTo: { patronus: 3 }, aura: { damage: 2, range: 1 } };
    const r = cast(battle([mage, ally, dementor]), new Rng(1), 'mage', 'patronus', 'foe');
    expect(r.outcome.damage).toBeGreaterThan(20);
  });
});

describe('Unforgivable Curses', () => {
  it('Avada Kedavra kills outright, halves a boss, and Protego cannot stop it', () => {
    const shielded = set(battle(), 'foe', { statuses: { reflecting: 1, shield: 10 } });
    const r = cast(shielded, scripted(15), 'mage', 'avada_kedavra', 'foe');
    expect(r.outcome.reflected).toBe(false);
    expect(unit(r.state, 'foe').hp).toBe(0);
    const boss = cast(battle([mage, { ...foe, boss: true }]), scripted(15), 'mage', 'avada_kedavra', 'foe');
    expect(unit(boss.state, 'foe').hp).toBe(15);
    expect(unit(boss.state, 'mage').cooldowns.avada_kedavra).toBeGreaterThan(100);
  });

  it('Imperio makes the target fight for the other side on its next turn', () => {
    const cursed = { ...ally, id: 'puppet', side: 'enemy' as const, x: 1, y: 0, statuses: undefined };
    let s = battle([mage, foe, cursed]);
    s = set(s, 'puppet', { statuses: { imperius: 1 } });
    s = endTurn(endTurn(s)); // foe, then the puppet
    expect(s.activeId).toBe('puppet');
    const r = enemyTurn(s, new Rng(1));
    expect(unit(r.state, 'puppet').side).toBe('enemy');
    expect(unit(r.state, 'foe').hp).toBeLessThan(30);
    expect(unit(r.state, 'mage').hp).toBe(20);
  });
});

describe('spells for friend or foe', () => {
  it('Diffindo cuts a friend free, and Finite strips a foe', () => {
    let s = set(battle(), 'ally', { statuses: { roped: 3 } });
    const r = cast(s, new Rng(1), 'mage', 'diffindo', 'ally');
    expect(r.outcome.damage).toBe(0);
    expect(unit(r.state, 'ally').statuses.roped).toBeUndefined();
    s = set(battle(), 'foe', { statuses: { shield: 5, reflecting: 1 } });
    s = cast(s, new Rng(1), 'mage', 'finite', 'foe').state;
    expect(unit(s, 'foe').statuses).toEqual({});
  });
});

describe('shapes of spells', () => {
  it('Ventus pushes everyone in the line from the caster', () => {
    const second = { ...foe, id: 'second', x: 2, y: 0 };
    const s = cast(battle([mage, ally, second, foe]), new Rng(1), 'mage', 'ventus', 'foe').state;
    expect(unit(s, 'second').x).toBe(3);
    expect(unit(s, 'foe').x).toBe(4);
  });

  it('Reducto blows a rock apart', () => {
    const s = cast(battle([mage, ally, foe], [[4, 0]]), scripted(15), 'mage', 'reducto', 'foe');
    expect(s.state.blocked).toEqual([]);
    expect(s.outcome.hits[0]!.shattered).toEqual([4, 0]);
  });

  it('Expulso throws everyone next to the target away from it', () => {
    const near = { ...foe, id: 'near', x: 3, y: 1 };
    const s = cast(battle([mage, ally, foe, near]), scripted(15), 'mage', 'expulso', 'foe').state;
    expect([unit(s, 'near').x, unit(s, 'near').y]).toEqual([3, 2]);
  });

  it('Oppugno birds peck the foes next to the target too', () => {
    const near = { ...foe, id: 'near', x: 3, y: 1 };
    const s = cast(battle([mage, ally, foe, near]), new Rng(1), 'mage', 'oppugno', 'foe').state;
    expect(unit(s, 'near').hp).toBe(29);
  });

  it('Wingardium Leviosa hits giants twice as hard by a rock', () => {
    const s = battle([mage, ally, { ...foe, size: 1.4 }], [[4, 0]]);
    expect(spellPreview(s, 'mage', 'wingardium', 'foe').damage).toBe(2 + 10);
  });
});

describe('holds and wands', () => {
  it('Levicorpus leaves the target unable to walk or strike', () => {
    const s = set(battle([mage, { ...foe, x: 1 }]), 'foe', { statuses: { hoisted: 1 } });
    expect(canAttack({ ...s, activeId: 'foe' }, 'foe', 'mage')).toBe(false);
  });

  it('Incarcerous ropes can be struggled out of', () => {
    let s = set(battle([mage, foe]), 'foe', { statuses: { roped: 3 } });
    s = endTurn(s, scripted(20));
    expect(s.log).toContainEqual({ type: 'freed', unitId: 'foe' });
  });

  it('Accio takes a dropped wand so its owner cannot pick it up', () => {
    let s = cast(battle(), scripted(1), 'mage', 'expelliarmus', 'foe').state;
    expect(s.wands.length).toBe(1);
    s = cast(refresh(s), new Rng(1), 'mage', 'accio', 'foe').state;
    expect(s.wands.length).toBe(0);
    expect(unit(s, 'foe').statuses.disarmed).toBe(2);
  });

  it('Elf magic needs no wand', () => {
    const dobby = { ...mage, spells: ['elf_magic'] };
    const s = set(battle([dobby, foe]), 'mage', { statuses: { disarmed: 2, silenced: 1 } });
    expect(castProblem(s, 'mage', 'elf_magic', 'foe')).toBeNull();
  });
});

describe('fear', () => {
  it('Riddikulus only costs ordinary foes one action', () => {
    const s = cast(battle(), new Rng(1), 'mage', 'riddikulus', 'foe').state;
    expect(unit(s, 'foe').statuses.frightened).toBe(1);
  });

  it('a muddled strike can go astray into a neighbour', () => {
    let s = battle([mage, { ...ally, x: 1, y: 0 }, { ...foe, x: 0, y: 1 }]);
    s = set(s, 'mage', { statuses: { confused: 1 } });
    const r = attack(s, scripted(1, 0), 'mage', 'foe');
    expect(r.outcome.fumbled).toBe(true);
    expect(r.outcome.stray?.unitId).toBe('ally');
  });
});
