import { spell, type SpellDef } from '../content/spells';
import { isSuccess, rollD20, rollNotation, skillCheck, type SkillCheckResult } from '../core/dice';
import type { Rng } from '../core/rng';
import type { AbilityId, Look } from '../core/state';

export type Side = 'player' | 'enemy';

export interface UnitSpec {
  id: string;
  name: string;
  side: Side;
  x: number;
  y: number;
  maxHp: number;
  /** Starting HP if not full (the player's HP carries over between battles). */
  hp?: number;
  ac: number;
  move: number;
  attackBonus: number;
  /** Dice notation for the basic attack, e.g. "1d8+2". */
  damage: string;
  /** Basic attack reach in tiles (1 = melee). */
  range: number;
  spells?: string[];
  /** Bonus to spell attack rolls (proficiency + casting ability + boons). */
  spellAttack?: number;
  /** DC enemies roll against for this unit's save spells. */
  saveDc?: number;
  /** Ability modifiers used when this unit makes a saving throw. */
  saves?: Partial<Record<AbilityId, number>>;
  /** Flat bonuses from boons. */
  mods?: { damage?: number; range?: number; cooldown?: number; enemyAttack?: number };
  /** Damage multiplier per spell id, e.g. Inferi fear fire: { incendio: 2 }. */
  weakTo?: Record<string, number>;
  /** Only these spells really hurt; anything else does at most 1 damage (Dementors). */
  onlyHurtBy?: string[];
  /** Hurts every enemy within `range` at the start of that enemy's turn. */
  aura?: { damage: number; range: number };
  /** Full-body look; creatures without one use `icon`. */
  look?: Look;
  icon?: string;
  /** Sprite size multiplier (half-giants are big, house-elves small). */
  size?: number;
}

export interface Statuses {
  stunned?: number;
  disarmed?: number;
  slowed?: number;
  burning?: number;
  /** Temporary hit points that absorb damage first. */
  shield?: number;
}

export interface Unit extends UnitSpec {
  hp: number;
  moved: boolean;
  cooldowns: Record<string, number>;
  statuses: Statuses;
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
  /** Things that happened automatically at turn start (burning, stunned skips), for the UI log. */
  log: TurnEvent[];
}

export type TurnEvent =
  | { type: 'burn'; unitId: string; damage: number; downed: boolean }
  | { type: 'aura'; unitId: string; sourceId: string; damage: number; downed: boolean }
  | { type: 'stunned'; unitId: string };

export interface AttackOutcome {
  attackerId: string;
  targetId: string;
  check: SkillCheckResult;
  hit: boolean;
  critical: boolean;
  damage: number;
  downed: boolean;
}

export interface CastOutcome {
  casterId: string;
  targetId: string;
  spellId: string;
  /** Spell attack roll, or the target's saving throw for save spells. */
  check?: SkillCheckResult;
  /** For save spells: true when the target failed its save. */
  landed: boolean;
  damage: number;
  healed: number;
  shield: number;
  status?: keyof Statuses | 'pushed';
  pushedTo?: [number, number];
  /** The target was weak to this spell. */
  weak: boolean;
  downed: boolean;
}

const manhattan = (ax: number, ay: number, bx: number, by: number) => Math.abs(ax - bx) + Math.abs(ay - by);

export const alive = (u: Unit) => u.hp > 0;
const roster = (s: BattleState, side: Side) => s.units.filter((u) => u.side === side);
const byId = (s: BattleState, id: string) => s.units.find((u) => u.id === id);

function mapUnit(s: BattleState, id: string, fn: (u: Unit) => Unit): BattleState {
  return { ...s, units: s.units.map((u) => (u.id === id ? fn(u) : u)) };
}

export function createBattle(opts: { width: number; height: number; blocked: [number, number][]; units: UnitSpec[] }): BattleState {
  const units: Unit[] = opts.units.map((u) => ({
    ...u,
    hp: Math.min(u.maxHp, u.hp ?? u.maxHp),
    moved: false,
    cooldowns: {},
    statuses: {},
  }));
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
    log: [],
  };
}

export function currentUnit(s: BattleState): Unit {
  const u = byId(s, s.activeId);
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

export function effectiveMove(u: Unit): number {
  return u.statuses.slowed ? Math.min(1, u.move) : u.move;
}

/** Tiles the unit can walk to this turn (breadth-first, 4-way, no passing through anyone). */
export function reachableTiles(s: BattleState, id: string): [number, number][] {
  const u = byId(s, id);
  if (!u || !alive(u) || u.moved) return [];
  const move = effectiveMove(u);
  const seen = new Set<string>([`${u.x},${u.y}`]);
  const queue: [number, number, number][] = [[u.x, u.y, 0]];
  const out: [number, number][] = [];
  while (queue.length) {
    const [x, y, d] = queue.shift()!;
    if (d === move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if (seen.has(key) || !isFree(s, nx, ny)) continue;
      seen.add(key);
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
  return mapUnit(s, id, (v) => ({ ...v, x, y, moved: true }));
}

export function canAttack(s: BattleState, attackerId: string, targetId: string): boolean {
  const a = byId(s, attackerId);
  const t = byId(s, targetId);
  return (
    !!a && !!t && alive(a) && alive(t) && !a.statuses.disarmed && a.side !== t.side &&
    manhattan(a.x, a.y, t.x, t.y) <= a.range
  );
}

export function spellRange(u: Unit, def: SpellDef): number {
  return def.range + (u.mods?.range ?? 0);
}

/** Why a spell cannot be cast right now, or null if it can. */
export function castProblem(s: BattleState, casterId: string, spellId: string, targetId: string): string | null {
  const c = byId(s, casterId);
  const t = byId(s, targetId);
  if (!c || !alive(c)) return 'caster is down';
  if (!c.spells?.includes(spellId)) return `${casterId} does not know ${spellId}`;
  if ((c.cooldowns[spellId] ?? 0) > 0) return `${spellId} is on cooldown`;
  if (c.statuses.disarmed) return `${casterId} is disarmed`;
  if (!t || !alive(t)) return 'no living target';
  const def = spell(spellId);
  const friendly = t.side === c.side;
  if (def.target === 'enemy' && friendly) return 'target must be an enemy';
  if (def.target === 'ally' && !friendly) return 'target must be an ally';
  if (manhattan(c.x, c.y, t.x, t.y) > spellRange(c, def)) return `${targetId} is out of range`;
  return null;
}

function withResult(s: BattleState): BattleState {
  if (s.result) return s;
  if (!roster(s, 'enemy').some(alive)) return { ...s, result: 'won' };
  if (!roster(s, 'player').some(alive)) return { ...s, result: 'lost' };
  return s;
}

/** Damage goes through the shield first. */
function hurt(u: Unit, amount: number): Unit {
  const shield = u.statuses.shield ?? 0;
  const absorbed = Math.min(shield, amount);
  const statuses = { ...u.statuses, shield: shield - absorbed || undefined };
  return { ...u, hp: Math.max(0, u.hp - (amount - absorbed)), statuses };
}

function rollDamage(rng: Rng, notation: string, critical: boolean, bonus: number): number {
  const first = rollNotation(rng, notation);
  let damage = first.total + bonus;
  if (critical) damage += rollNotation(rng, notation).rolls.reduce((sum, r) => sum + r, 0);
  return Math.max(1, damage);
}

/** d20 + attack bonus vs AC. A natural 20 doubles the damage dice. Ends the attacker's turn. */
export function attack(
  s: BattleState,
  rng: Rng,
  attackerId: string,
  targetId: string,
): { state: BattleState; outcome: AttackOutcome } {
  const a = assertActive(s, attackerId);
  const t = byId(s, targetId);
  if (!t || !alive(t)) throw new Error(`No living target ${targetId}`);
  if (t.side === a.side) throw new Error('Cannot attack a unit on the same side');
  if (a.statuses.disarmed) throw new Error(`${attackerId} is disarmed`);
  if (manhattan(a.x, a.y, t.x, t.y) > a.range) throw new Error(`${targetId} is out of range`);

  const check = skillCheck(rng, { modifier: a.attackBonus + (t.mods?.enemyAttack ?? 0), dc: t.ac });
  const hit = isSuccess(check.outcome);
  const critical = check.outcome === 'critical_success';
  const rolled = hit ? rollDamage(rng, a.damage, critical, 0) : 0;
  const damage = t.onlyHurtBy ? Math.min(1, rolled) : rolled;
  const after = withResult(mapUnit(s, targetId, (u) => hurt(u, damage)));
  const downed = !alive(byId(after, targetId)!);
  const outcome: AttackOutcome = { attackerId, targetId, check, hit, critical, damage, downed };
  return { state: after.result ? after : endTurn(after), outcome };
}

/** Push `t` straight away from `from` by up to `tiles`, stopping at walls and units. */
function pushAway(s: BattleState, from: Unit, t: Unit, tiles: number): [number, number] {
  const dx = Math.sign(t.x - from.x);
  const dy = dx === 0 ? Math.sign(t.y - from.y) : 0;
  let [x, y] = [t.x, t.y];
  for (let i = 0; i < tiles; i++) {
    if (!isFree(s, x + dx, y + dy)) break;
    x += dx;
    y += dy;
  }
  return [x, y];
}

/** Cast a known spell. Ends the caster's turn and starts the spell's cooldown. */
export function cast(
  s: BattleState,
  rng: Rng,
  casterId: string,
  spellId: string,
  targetId: string,
): { state: BattleState; outcome: CastOutcome } {
  assertActive(s, casterId);
  const problem = castProblem(s, casterId, spellId, targetId);
  if (problem) throw new Error(problem);
  const c = byId(s, casterId)!;
  const t = byId(s, targetId)!;
  const def = spell(spellId);
  const outcome: CastOutcome = { casterId, targetId, spellId, landed: false, damage: 0, healed: 0, shield: 0, weak: false, downed: false };
  let state = s;
  let critical = false;

  if (def.kind === 'attack') {
    outcome.check = skillCheck(rng, { modifier: (c.spellAttack ?? 0) + (t.mods?.enemyAttack ?? 0), dc: t.ac });
    outcome.landed = isSuccess(outcome.check.outcome);
    critical = outcome.check.outcome === 'critical_success';
  } else if (def.kind === 'save') {
    // The target rolls; the spell lands when the save fails.
    const save = rollD20(rng);
    const modifier = t.saves?.[def.save!] ?? 0;
    const dc = c.saveDc ?? 12;
    const total = save.kept + modifier;
    const resisted = save.kept === 20 || (save.kept !== 1 && total >= dc);
    outcome.check = {
      natural: save.kept,
      rolls: save.rolls,
      total,
      dc,
      outcome: save.kept === 20 ? 'critical_success' : save.kept === 1 ? 'critical_failure' : resisted ? 'success' : 'failure',
    };
    outcome.landed = !resisted;
  } else {
    outcome.landed = true;
  }

  if (def.kind === 'heal') {
    const amount = rollNotation(rng, def.amount!).total;
    outcome.healed = Math.min(amount, t.maxHp - t.hp);
    state = mapUnit(state, targetId, (u) => ({
      ...u,
      hp: u.hp + outcome.healed,
      statuses: { ...u.statuses, burning: undefined },
    }));
  } else if (def.kind === 'ward') {
    outcome.shield = Number(def.amount);
    state = mapUnit(state, targetId, (u) => ({ ...u, statuses: { ...u.statuses, shield: (u.statuses.shield ?? 0) + outcome.shield } }));
  } else {
    const bonus = c.mods?.damage ?? 0;
    if (def.damage) {
      if (outcome.landed) outcome.damage = rollDamage(rng, def.damage, critical, bonus);
      else if (def.kind === 'save') outcome.damage = Math.floor(rollNotation(rng, def.damage).total / 2);
    }
    const mult = t.weakTo?.[spellId] ?? 1;
    if (outcome.damage > 0 && mult !== 1) {
      outcome.damage = Math.max(1, Math.round(outcome.damage * mult));
      outcome.weak = mult > 1;
    }
    if (t.onlyHurtBy && !t.onlyHurtBy.includes(spellId)) outcome.damage = Math.min(1, outcome.damage);
    state = mapUnit(state, targetId, (u) => hurt(u, outcome.damage));
    const st = def.status;
    if (outcome.landed && st && alive(byId(state, targetId)!)) {
      outcome.status = st.id === 'shielded' ? 'shield' : st.id;
      if (st.id === 'pushed') {
        const target = byId(state, targetId)!;
        outcome.pushedTo = pushAway(state, c, target, st.turns);
        state = mapUnit(state, targetId, (u) => ({ ...u, x: outcome.pushedTo![0], y: outcome.pushedTo![1] }));
      } else if (st.id !== 'shielded') {
        const key = st.id;
        state = mapUnit(state, targetId, (u) => ({
          ...u,
          statuses: { ...u.statuses, [key]: Math.max(u.statuses[key] ?? 0, st.turns) },
        }));
      }
    }
  }

  outcome.downed = !alive(byId(state, targetId)!);
  const cooldown = Math.max(1, def.cooldown + (c.mods?.cooldown ?? 0));
  state = mapUnit(state, casterId, (u) => ({ ...u, cooldowns: { ...u.cooldowns, [spellId]: cooldown } }));
  state = withResult(state);
  return { state: state.result ? state : endTurn(state), outcome };
}

/** Statuses that last "until the end of your next turn" tick down here. */
function endOfTurn(u: Unit): Unit {
  const dec = (n?: number) => (n && n > 1 ? n - 1 : undefined);
  return { ...u, statuses: { ...u.statuses, disarmed: dec(u.statuses.disarmed), slowed: dec(u.statuses.slowed) } };
}

const BURN_DAMAGE = 2;

/**
 * Pass to the other side's next living unit (or stay on this side if the other
 * has none). At the start of a unit's turn: burning hurts, cooldowns tick, and a
 * stunned unit loses the turn.
 */
export function endTurn(s: BattleState): BattleState {
  if (s.result) throw new Error('The battle is over');
  let state = mapUnit({ ...s, log: [] }, s.activeId, endOfTurn);
  const log: TurnEvent[] = [];
  for (let safety = 0; safety < 64; safety++) {
    state = advance(state);
    let u = currentUnit(state);
    const cooldowns = Object.fromEntries(
      Object.entries(u.cooldowns).map(([k, v]) => [k, Math.max(0, v - 1)]).filter(([, v]) => (v as number) > 0),
    );
    u = { ...u, cooldowns };
    if (u.statuses.burning) {
      u = hurt(u, BURN_DAMAGE);
      u = { ...u, statuses: { ...u.statuses, burning: u.statuses.burning! > 1 ? u.statuses.burning! - 1 : undefined } };
      log.push({ type: 'burn', unitId: u.id, damage: BURN_DAMAGE, downed: !alive(u) });
    }
    for (const src of state.units) {
      if (!src.aura || !alive(src) || src.side === u.side || !alive(u)) continue;
      if (manhattan(src.x, src.y, u.x, u.y) > src.aura.range) continue;
      u = hurt(u, src.aura.damage);
      log.push({ type: 'aura', unitId: u.id, sourceId: src.id, damage: src.aura.damage, downed: !alive(u) });
    }
    const stunned = alive(u) && !!u.statuses.stunned;
    if (stunned) {
      u = { ...u, statuses: { ...u.statuses, stunned: u.statuses.stunned! > 1 ? u.statuses.stunned! - 1 : undefined } };
      log.push({ type: 'stunned', unitId: u.id });
    }
    state = withResult(mapUnit(state, u.id, () => u));
    if (state.result) return { ...state, log };
    if (alive(u) && !stunned) return { ...state, log };
  }
  throw new Error('No unit could take a turn');
}

/** Hand the turn to the next living unit of the other side (or the same side if the other is gone). */
function advance(s: BattleState): BattleState {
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
