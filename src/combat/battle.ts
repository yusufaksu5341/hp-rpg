import { spell, type SpellDef } from '../content/spells';
import { rollD20, type SkillCheckResult } from '../core/dice';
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
  /** Armour class: what risky (gamble) attack spells have to beat. */
  ac: number;
  move: number;
  /** Kept for content and descriptions; strikes no longer roll. */
  attackBonus: number;
  /** Dice notation for the basic strike, e.g. "1d8+2". Damage is the average, no roll. */
  damage: string;
  /** Basic strike reach in tiles (1 = melee). */
  range: number;
  spells?: string[];
  /** Bonus to the d20 for risky attack spells. */
  spellAttack?: number;
  /** DC enemies must beat when resisting this unit's risky save spells. */
  saveDc?: number;
  /** Ability modifiers used when this unit resists a risky spell. */
  saves?: Partial<Record<AbilityId, number>>;
  /** Maximum willpower; spend it to empower spells. */
  willpower?: number;
  /** Flat bonuses from boons. enemyAttack lowers damage this unit takes from enemy strikes. */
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
  /** Just shook off a stun or disarm: cannot be stunned or disarmed again for a while. */
  steadfast?: number;
  /** Temporary hit points that absorb damage first. */
  shield?: number;
}

export interface Unit extends UnitSpec {
  hp: number;
  /** Willpower left to spend. */
  wp: number;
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
  /** Things that happened automatically at turn start (burning, auras, stunned skips), for the UI. */
  log: TurnEvent[];
}

export type TurnEvent =
  | { type: 'burn'; unitId: string; damage: number; downed: boolean }
  | { type: 'aura'; unitId: string; sourceId: string; damage: number; downed: boolean }
  | { type: 'stunned'; unitId: string };

/** Why a hit did more (or less) damage than usual, for popups. */
export type Bonus = 'empowered' | 'exposed' | 'flank' | 'weak' | 'resisted' | 'collision' | 'steadfast';

export interface AttackOutcome {
  attackerId: string;
  targetId: string;
  damage: number;
  bonuses: Bonus[];
  downed: boolean;
}

export interface CastOutcome {
  casterId: string;
  targetId: string;
  spellId: string;
  /** Risky spells only: the d20 the caster (attack) or the target (save) rolled. */
  check?: SkillCheckResult;
  gamble: boolean;
  landed: boolean;
  damage: number;
  healed: number;
  shield: number;
  status?: keyof Statuses | 'pushed';
  pushedTo?: [number, number];
  /** A unit the target was pushed into (both take collision damage). */
  collidedWith?: string;
  bonuses: Bonus[];
  /** Willpower spent on this cast. */
  empower: number;
  /** The target was weak to this spell. */
  weak: boolean;
  downed: boolean;
}

export const EMPOWER_DAMAGE = 2;
export const EMPOWER_HEAL = 3;
export const FLANK_DAMAGE = 2;
export const COLLISION_DAMAGE = 2;
export const BURN_DAMAGE = 2;

const manhattan = (ax: number, ay: number, bx: number, by: number) => Math.abs(ax - bx) + Math.abs(ay - by);

export const alive = (u: Unit) => u.hp > 0;
const roster = (s: BattleState, side: Side) => s.units.filter((u) => u.side === side);
const byId = (s: BattleState, id: string) => s.units.find((u) => u.id === id);

function mapUnit(s: BattleState, id: string, fn: (u: Unit) => Unit): BattleState {
  return { ...s, units: s.units.map((u) => (u.id === id ? fn(u) : u)) };
}

/** Average of a dice notation like "2d6+1" (damage is deterministic outside risky spells). */
export function averageOf(notation: string): number {
  const m = /^(\d*)d(\d+)([+-]\d+)?$/.exec(notation.replace(/\s+/g, ''));
  if (!m) return Number(notation) || 0;
  const count = m[1] ? Number(m[1]) : 1;
  return Math.floor((count * (Number(m[2]) + 1)) / 2) + Number(m[3] ?? 0);
}

/** Highest result of a dice notation: what a risky spell does when it lands. */
export function maximumOf(notation: string): number {
  const m = /^(\d*)d(\d+)([+-]\d+)?$/.exec(notation.replace(/\s+/g, ''));
  if (!m) return Number(notation) || 0;
  return (m[1] ? Number(m[1]) : 1) * Number(m[2]) + Number(m[3] ?? 0);
}

export function createBattle(opts: { width: number; height: number; blocked: [number, number][]; units: UnitSpec[] }): BattleState {
  const units: Unit[] = opts.units.map((u) => ({
    ...u,
    hp: Math.min(u.maxHp, u.hp ?? u.maxHp),
    wp: u.willpower ?? 0,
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

/** Tiles the unit could walk to (breadth-first, 4-way, no passing through anyone), ignoring whether it already moved. */
export function walkableTiles(s: BattleState, id: string): [number, number][] {
  const u = byId(s, id);
  if (!u || !alive(u)) return [];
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

/** Tiles the unit can still walk to this turn. */
export function reachableTiles(s: BattleState, id: string): [number, number][] {
  const u = byId(s, id);
  return !u || u.moved ? [] : walkableTiles(s, id);
}

/** Shortest walking path from the unit to (x, y), excluding its own tile (for the walk animation). */
export function pathTo(s: BattleState, id: string, x: number, y: number): [number, number][] {
  const u = byId(s, id);
  if (!u) return [];
  const start = `${u.x},${u.y}`;
  const prev = new Map<string, string>();
  const seen = new Set([start]);
  const queue: [number, number][] = [[u.x, u.y]];
  while (queue.length) {
    const [cx, cy] = queue.shift()!;
    if (cx === x && cy === y) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      const key = `${nx},${ny}`;
      if (seen.has(key) || !isFree(s, nx, ny)) continue;
      seen.add(key);
      prev.set(key, `${cx},${cy}`);
      queue.push([nx, ny]);
    }
  }
  const path: [number, number][] = [];
  let key = `${x},${y}`;
  while (key !== start && prev.has(key)) {
    const [px, py] = key.split(',').map(Number) as [number, number];
    path.unshift([px, py]);
    key = prev.get(key)!;
  }
  return path;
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

/** Another unit of the attacker's side stands next to the target. */
function flanked(s: BattleState, attacker: Unit, target: Unit): boolean {
  return s.units.some(
    (u) => alive(u) && u.side === attacker.side && u.id !== attacker.id && manhattan(u.x, u.y, target.x, target.y) === 1,
  );
}

/**
 * Damage after every modifier: flanking, a stunned (exposed) target, weaknesses,
 * Dementor-style immunity and boons. Shared by the rules, the UI previews and
 * enemy intents so they always agree.
 */
export function finalDamage(
  s: BattleState,
  attacker: Unit,
  target: Unit,
  base: number,
  spellId: string | null,
): { damage: number; bonuses: Bonus[] } {
  const bonuses: Bonus[] = [];
  let damage = base;
  if (flanked(s, attacker, target)) {
    damage += FLANK_DAMAGE;
    bonuses.push('flank');
  }
  if (!spellId && target.mods?.enemyAttack) damage = Math.max(1, damage + target.mods.enemyAttack);
  if (target.statuses.stunned) {
    damage = Math.round(damage * 1.5);
    bonuses.push('exposed');
  }
  const mult = spellId ? (target.weakTo?.[spellId] ?? 1) : 1;
  if (mult !== 1) {
    damage = Math.max(1, Math.round(damage * mult));
    if (mult > 1) bonuses.push('weak');
  }
  if (target.onlyHurtBy && !(spellId && target.onlyHurtBy.includes(spellId)) && damage > 1) {
    damage = 1;
    bonuses.push('resisted');
  }
  return { damage: Math.max(0, damage), bonuses };
}

/** Damage a basic strike would do right now. */
export function strikeDamage(s: BattleState, attackerId: string, targetId: string): { damage: number; bonuses: Bonus[] } {
  const a = byId(s, attackerId)!;
  const t = byId(s, targetId)!;
  return finalDamage(s, a, t, averageOf(a.damage), null);
}

/** Basic strike: always lands for average damage plus bonuses. Ends the attacker's turn. */
export function attack(
  s: BattleState,
  _rng: Rng,
  attackerId: string,
  targetId: string,
): { state: BattleState; outcome: AttackOutcome } {
  const a = assertActive(s, attackerId);
  const t = byId(s, targetId);
  if (!t || !alive(t)) throw new Error(`No living target ${targetId}`);
  if (t.side === a.side) throw new Error('Cannot attack a unit on the same side');
  if (a.statuses.disarmed) throw new Error(`${attackerId} is disarmed`);
  if (manhattan(a.x, a.y, t.x, t.y) > a.range) throw new Error(`${targetId} is out of range`);
  const { damage, bonuses } = strikeDamage(s, attackerId, targetId);
  const after = withResult(mapUnit(s, targetId, (u) => hurt(u, damage)));
  const outcome: AttackOutcome = { attackerId, targetId, damage, bonuses, downed: !alive(byId(after, targetId)!) };
  return { state: after.result ? after : endTurn(after), outcome };
}

/** Push `t` straight away from `from`; reports where it stops and what it hit. */
function pushAway(s: BattleState, from: Unit, t: Unit, tiles: number): { to: [number, number]; blocked: boolean; into?: string } {
  const dx = Math.sign(t.x - from.x);
  const dy = dx === 0 ? Math.sign(t.y - from.y) : 0;
  let [x, y] = [t.x, t.y];
  for (let i = 0; i < tiles; i++) {
    if (!isFree(s, x + dx, y + dy)) return { to: [x, y], blocked: true, into: unitAt(s, x + dx, y + dy)?.id };
    x += dx;
    y += dy;
  }
  return { to: [x, y], blocked: false };
}

/** What a spell would do right now, without rolling: for previews and AI plans. */
export function spellPreview(
  s: BattleState,
  casterId: string,
  spellId: string,
  targetId: string,
  empower = 0,
): { damage: number; bonuses: Bonus[]; healed: number; shield: number; gamble: boolean } {
  const c = byId(s, casterId)!;
  const t = byId(s, targetId)!;
  const def = spell(spellId);
  const base = def.damage ? (def.gamble ? maximumOf(def.damage) : averageOf(def.damage)) + (c.mods?.damage ?? 0) : 0;
  const hit = def.damage ? finalDamage(s, c, t, base + empower * EMPOWER_DAMAGE, spellId) : { damage: 0, bonuses: [] as Bonus[] };
  const healed = def.kind === 'heal' ? Math.min(averageOf(def.amount!) + empower * EMPOWER_HEAL, t.maxHp - t.hp) : 0;
  const shield = def.kind === 'ward' ? Number(def.amount) + empower * EMPOWER_HEAL : 0;
  return { damage: hit.damage, bonuses: hit.bonuses, healed, shield, gamble: !!def.gamble };
}

/**
 * Cast a known spell, optionally spending willpower to empower it. Ordinary
 * spells always land. Risky (gamble) spells roll a d20, against AC for attack
 * spells or the target's save for save spells, and land at full power or not
 * at all. Ends the caster's turn and starts the cooldown.
 */
export function cast(
  s: BattleState,
  rng: Rng,
  casterId: string,
  spellId: string,
  targetId: string,
  empower = 0,
): { state: BattleState; outcome: CastOutcome } {
  assertActive(s, casterId);
  const problem = castProblem(s, casterId, spellId, targetId);
  if (problem) throw new Error(problem);
  const c = byId(s, casterId)!;
  const t = byId(s, targetId)!;
  if (!Number.isInteger(empower) || empower < 0 || empower > c.wp) throw new Error(`Cannot spend ${empower} willpower`);
  const def = spell(spellId);
  const preview = spellPreview(s, casterId, spellId, targetId, empower);
  const outcome: CastOutcome = {
    casterId,
    targetId,
    spellId,
    gamble: !!def.gamble,
    landed: true,
    damage: 0,
    healed: 0,
    shield: 0,
    bonuses: empower > 0 ? ['empowered'] : [],
    empower,
    weak: false,
    downed: false,
  };
  let state = mapUnit(s, casterId, (u) => ({ ...u, wp: u.wp - empower }));

  if (def.gamble) {
    const roll = rollD20(rng);
    const save = def.kind === 'save';
    const modifier = save ? (t.saves?.[def.save!] ?? 0) : (c.spellAttack ?? 0);
    const dc = save ? (c.saveDc ?? 12) : t.ac;
    const total = roll.kept + modifier;
    const beat = roll.kept === 20 || (roll.kept !== 1 && total >= dc);
    outcome.check = {
      natural: roll.kept,
      rolls: roll.rolls,
      total,
      dc,
      outcome: roll.kept === 20 ? 'critical_success' : roll.kept === 1 ? 'critical_failure' : beat ? 'success' : 'failure',
    };
    // For save spells the roller is the target: beating the DC means resisting.
    outcome.landed = save ? !beat : beat;
  }

  if (outcome.landed) {
    if (def.kind === 'heal') {
      outcome.healed = preview.healed;
      state = mapUnit(state, targetId, (u) => ({ ...u, hp: u.hp + outcome.healed, statuses: { ...u.statuses, burning: undefined } }));
    } else if (def.kind === 'ward') {
      outcome.shield = preview.shield;
      state = mapUnit(state, targetId, (u) => ({ ...u, statuses: { ...u.statuses, shield: (u.statuses.shield ?? 0) + outcome.shield } }));
    } else {
      outcome.damage = preview.damage;
      outcome.bonuses.push(...preview.bonuses);
      outcome.weak = preview.bonuses.includes('weak');
      state = mapUnit(state, targetId, (u) => hurt(u, outcome.damage));
      const st = def.status;
      if (st && alive(byId(state, targetId)!)) {
        outcome.status = st.id === 'shielded' ? 'shield' : st.id;
        if (st.id === 'pushed') {
          const push = pushAway(state, c, byId(state, targetId)!, st.turns);
          outcome.pushedTo = push.to;
          state = mapUnit(state, targetId, (u) => ({ ...u, x: push.to[0], y: push.to[1] }));
          if (push.blocked) {
            // Slammed into a wall, the edge of the field or another unit.
            outcome.bonuses.push('collision');
            outcome.damage += COLLISION_DAMAGE;
            state = mapUnit(state, targetId, (u) => hurt(u, COLLISION_DAMAGE));
            if (push.into) {
              outcome.collidedWith = push.into;
              state = mapUnit(state, push.into, (u) => hurt(u, COLLISION_DAMAGE));
            }
          }
        } else if ((st.id === 'stunned' || st.id === 'disarmed') && byId(state, targetId)!.statuses.steadfast) {
          // Too soon after the last stun or disarm: it slides off.
          outcome.status = undefined;
          outcome.bonuses.push('steadfast');
        } else if (st.id !== 'shielded') {
          const key = st.id;
          state = mapUnit(state, targetId, (u) => ({
            ...u,
            statuses: { ...u.statuses, [key]: Math.max(u.statuses[key] ?? 0, st.turns) },
          }));
        }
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
  // Coming out of a disarm makes you steadfast for your next two turns.
  const freed = u.statuses.disarmed === 1;
  const steadfast = freed ? 2 : dec(u.statuses.steadfast);
  return { ...u, statuses: { ...u.statuses, disarmed: dec(u.statuses.disarmed), slowed: dec(u.statuses.slowed), steadfast } };
}

/**
 * Pass to the other side's next living unit (or stay on this side if the other
 * has none). At the start of a unit's turn: willpower recovers by 1, cooldowns
 * tick, burning and auras hurt, and a stunned unit loses the turn.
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
    u = { ...u, cooldowns, wp: Math.min(u.willpower ?? 0, u.wp + 1) };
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
      const still = u.statuses.stunned! > 1 ? u.statuses.stunned! - 1 : undefined;
      // Losing a turn to a stun makes you steadfast once it wears off.
      u = { ...u, statuses: { ...u.statuses, stunned: still, steadfast: still ? u.statuses.steadfast : 2 } };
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
