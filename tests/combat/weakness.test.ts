import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { attack, cast, createBattle, currentUnit, endTurn, type UnitSpec } from '../../src/combat/battle';

const mage: UnitSpec = {
  id: 'mage', name: 'Mage', side: 'player', x: 0, y: 0, maxHp: 20, ac: 12, move: 3, attackBonus: 4,
  damage: '1d6', range: 4, spellAttack: 5, saveDc: 13, spells: ['incendio', 'patronus', 'stupefy'],
};
const inferius: UnitSpec = {
  id: 'inf', name: 'Inferius', side: 'enemy', x: 2, y: 0, maxHp: 30, ac: 9, move: 2, attackBonus: 3, damage: '1d6', range: 1,
  weakTo: { incendio: 2 },
};
const dementor: UnitSpec = {
  id: 'dem', name: 'Dementor', side: 'enemy', x: 2, y: 0, maxHp: 30, ac: 10, move: 3, attackBonus: 4, damage: '1d6', range: 1,
  onlyHurtBy: ['patronus'], weakTo: { patronus: 3 }, aura: { damage: 2, range: 1 },
};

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
const battle = (foe: UnitSpec) => createBattle({ width: 8, height: 6, blocked: [], units: [mage, foe] });
const hp = (s: ReturnType<typeof battle>, id: string) => s.units.find((u) => u.id === id)!.hp;

describe('weaknesses', () => {
  it('multiplies damage from a spell the target is weak to, and says so', () => {
    // incendio: attack 15 hits, d8 = 5 -> x2 = 10
    const { state, outcome } = cast(battle(inferius), scripted(15, 5), 'mage', 'incendio', 'inf');
    expect(outcome).toMatchObject({ damage: 10, weak: true });
    // 30 - 10, then Incendio's burning ticks for 2 at the start of its turn.
    expect(hp(state, 'inf')).toBe(18);
  });

  it('leaves other spells at normal damage', () => {
    const { outcome } = cast(battle(inferius), scripted(15, 4), 'mage', 'stupefy', 'inf');
    expect(outcome).toMatchObject({ damage: 4, weak: false });
  });

  it('a Dementor shrugs off anything but the Patronus (1 damage at most)', () => {
    const spell = cast(battle(dementor), scripted(15, 6), 'mage', 'stupefy', 'dem').outcome;
    expect(spell.damage).toBe(1);
    const s = battle({ ...dementor, x: 1 });
    expect(attack(s, scripted(15, 6), 'mage', 'dem').outcome.damage).toBe(1);
  });

  it('the Patronus hits a Dementor hard', () => {
    // patronus: attack 15 hits, 1d6 = 4 -> x3 = 12
    const { outcome } = cast(battle(dementor), scripted(15, 4), 'mage', 'patronus', 'dem');
    expect(outcome).toMatchObject({ damage: 12, weak: true });
  });

  it('a despair aura hurts enemies next to it at the start of their turn', () => {
    let s = battle({ ...dementor, x: 1 });
    s = endTurn(s); // dementor's turn
    s = endTurn(s); // back to the mage, who stands next to the dementor
    expect(currentUnit(s).id).toBe('mage');
    expect(hp(s, 'mage')).toBe(18);
    expect(s.log).toContainEqual({ type: 'aura', unitId: 'mage', sourceId: 'dem', damage: 2, downed: false });
  });

  it('auras do nothing at range', () => {
    let s = battle({ ...dementor, x: 5 });
    s = endTurn(endTurn(s));
    expect(hp(s, 'mage')).toBe(20);
  });
});
