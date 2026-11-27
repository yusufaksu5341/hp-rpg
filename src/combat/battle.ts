import { isSuccess, rollNotation, skillCheck, type SkillCheckResult } from '../core/dice';
import type { Rng } from '../core/rng';

export type Side = 'player' | 'enemy';

export interface UnitSpec {
  id: string;
  name: string;
  side: Side;
  x: number;
  y: number;
  maxHp: number;
  ac: number;
  move: number;
  attackBonus: number;
  /** Dice notation, e.g. "1d8+2". */
  damage: string;
  /** Attack reach in tiles (1 = melee). */
  range: number;
}

export interface Unit extends UnitSpec {
  hp: number;
  moved: boolean;
}

export interface BattleState {
  width: number;
  height: number;
  blocked: [number, number][];
  units: Unit[];
  activeId: string;
  /** Per side, the index in that side's roster to try next. */
  cursor: Record<Side, number>;
  round: number;
  result: 'won' | 'lost' | null;
}

export interface AttackOutcome {
  attackerId: string;
  targetId: string;
  check: SkillCheckResult;
  hit: boolean;
  critical: boolean;
  damage: number;
  downed: boolean;
}

const manhattan = (ax: number, ay: number, bx: number, by: number) => Math.abs(ax - bx) + Math.abs(ay - by);

export const alive = (u: Unit) => u.hp > 0;
const roster = (s: BattleState, side: Side) => s.units.filter((u) => u.side === side);

export function createBattle(opts: { width: number; height: number; blocked: [number, number][]; units: UnitSpec[] }): BattleState {
  const units = opts.units.map((u) => ({ ...u, hp: u.maxHp, moved: false }));
  const first = units.find((u) => u.side === 'player');
  if (!first || !units.some((u) => u.side === 'enemy')) throw new Error('A battle needs both sides');
  return {
    width: opts.width,
    height: opts.height,
    blocked: opts.blocked.map(([x, y]) => [x, y]),
    units,
    activeId: first.id,
    cursor: { player: 1, enemy: 0 },
    round: 1,
    result: null,
  };
}

export function currentUnit(s: BattleState): Unit {
  const u = s.units.find((v) => v.id === s.activeId);
  if (!u) throw new Error(`Active unit ${s.activeId} missing`);
  return u;
}

export function unitAt(s: BattleState, x: number, y: number): Unit | undefined {
  return s.units.find((u) => alive(u) && u.x === x && u.y === y);
}

function isFree(s: BattleState, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= s.width || y >= s.height) return false;
  if (s.blocked.some(([bx, by]) => bx === x && by === y)) return false;
  return !unitAt(s, x, y);
}

function assertActive(s: BattleState, id: string): Unit {
  if (s.result) throw new Error('The battle is over');
  const u = currentUnit(s);
  if (u.id !== id) throw new Error(`It is not ${id}'s turn`);
  return u;
}

/** Tiles the unit can walk to this turn (breadth-first, 4-way, no passing through anyone). */
export function reachableTiles(s: BattleState, id: string): [number, number][] {
  const u = s.units.find((v) => v.id === id);
  if (!u || !alive(u) || u.moved) return [];
  const seen = new Map<string, number>([[`${u.x},${u.y}`, 0]]);
  const queue: [number, number, number][] = [[u.x, u.y, 0]];
  const out: [number, number][] = [];
  while (queue.length) {
    const [x, y, d] = queue.shift()!;
    if (d === u.move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if (seen.has(key) || !isFree(s, nx, ny)) continue;
      seen.set(key, d + 1);
      out.push([nx, ny]);
      queue.push([nx, ny, d + 1]);
    }
  }
  return out;
}

export function moveUnit(s: BattleState, id: string, x: number, y: number): BattleState {
  const u = assertActive(s, id);
  if (u.moved) throw new Error(`${id} already moved this turn`);
  if (!reachableTiles(s, id).some(([rx, ry]) => rx === x && ry === y)) {
    throw new Error(`${id} cannot reach ${x},${y}`);
  }
  return { ...s, units: s.units.map((v) => (v.id === id ? { ...v, x, y, moved: true } : v)) };
}

export function canAttack(s: BattleState, attackerId: string, targetId: string): boolean {
  const a = s.units.find((u) => u.id === attackerId);
  const t = s.units.find((u) => u.id === targetId);
  return !!a && !!t && alive(a) && alive(t) && a.side !== t.side && manhattan(a.x, a.y, t.x, t.y) <= a.range;
}

function withResult(s: BattleState): BattleState {
  if (!roster(s, 'enemy').some(alive)) return { ...s, result: 'won' };
  if (!roster(s, 'player').some(alive)) return { ...s, result: 'lost' };
  return s;
}

/** d20 + attack bonus vs AC. A natural 20 doubles the damage dice. Ends the attacker's turn. */
export function attack(
  s: BattleState,
  rng: Rng,
  attackerId: string,
  targetId: string,
): { state: BattleState; outcome: AttackOutcome } {
  const a = assertActive(s, attackerId);
  const t = s.units.find((u) => u.id === targetId);
  if (!t || !alive(t)) throw new Error(`No living target ${targetId}`);
  if (t.side === a.side) throw new Error('Cannot attack a unit on the same side');
  if (manhattan(a.x, a.y, t.x, t.y) > a.range) throw new Error(`${targetId} is out of range`);

  const check = skillCheck(rng, { modifier: a.attackBonus, dc: t.ac });
  const hit = isSuccess(check.outcome);
  const critical = check.outcome === 'critical_success';
  let damage = 0;
  if (hit) {
    const first = rollNotation(rng, a.damage);
    damage = first.total;
    if (critical) damage += rollNotation(rng, a.damage).rolls.reduce((sum, r) => sum + r, 0);
    damage = Math.max(1, damage);
  }
  const hp = Math.max(0, t.hp - damage);
  const units = s.units.map((u) => (u.id === targetId ? { ...u, hp } : u));
  const after = withResult({ ...s, units });
  const outcome: AttackOutcome = { attackerId, targetId, check, hit, critical, damage, downed: hp === 0 };
  return { state: after.result ? after : endTurn(after), outcome };
}

/** Pass to the other side's next living unit (or stay on this side if the other has none). */
export function endTurn(s: BattleState): BattleState {
  if (s.result) throw new Error('The battle is over');
  const side = currentUnit(s).side;
  const other: Side = side === 'player' ? 'enemy' : 'player';
  const nextSide = roster(s, other).some(alive) ? other : side;
  const list = roster(s, nextSide);
  let cursor = s.cursor[nextSide];
  let round = s.round;
  let next: Unit | undefined;
  for (let i = 0; i < list.length; i++) {
    const idx = (cursor + i) % list.length;
    if (alive(list[idx]!)) {
      next = list[idx];
      if (nextSide === 'player' && cursor + i >= list.length) round++;
      cursor = idx + 1;
      break;
    }
  }
  if (!next) throw new Error('No living unit to act');
  return {
    ...s,
    round,
    activeId: next.id,
    cursor: { ...s.cursor, [nextSide]: cursor % list.length },
    units: s.units.map((u) => (u.id === next.id ? { ...u, moved: false } : u)),
  };
}

export { manhattan };
