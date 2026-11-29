import { spell, spellCost, type SpellDef } from '../content/spells';
import { rollD20 } from '../core/dice';
import { Rng } from '../core/rng';
import {
  HARMFUL,
  SHATTER_DAMAGE,
  alive,
  isBig,
  reaches,
  applyEffect,
  chance,
  byId,
  hasWand,
  hurt,
  isFree,
  manhattan,
  mapUnit,
  nextToRubble,
  stumble,
  summonSnake,
  unitAt,
} from './effects';
import type { AttackOutcome, BattleState, Bonus, CastOutcome, Hit, Side, StatusId, TurnEvent, Unit, UnitSpec } from './types';

export * from './types';
export { alive, hasWand, manhattan, unitAt };

export const EMPOWER_DAMAGE = 2;
export const EMPOWER_HEAL = 3;
export const FLANK_DAMAGE = 2;
export const BURN_DAMAGE = 2;
export const BLEED_DAMAGE = 3;
export const SUNDER_DAMAGE = 2;
/** A hit on a Stunned unit wakes it, with this much extra. */
export const EXPOSED_DAMAGE = 3;
/** A disarmed wizard punches. */
export const PUNCH = '1d4';
/** Padfoot's bite. */
export const BITE = '2d6+2';
export const ANIMAGUS_MOVE = 2;
/** A boss in its second phase hits this much harder. */
export const ENRAGE_DAMAGE = 3;
/** Cooldown that never runs out within a battle. */
const ONCE = 999;
/** Ambushers add this to their initiative. */
export const AMBUSH_INITIATIVE = 5;

/** Summoned creatures fight but do not decide the battle. */
/** The side a unit really belongs to: under the Imperius Curse it only fights for the other one. */
export const trueSide = (u: Unit): Side => (u.statuses.imperius ? (u.side === 'player' ? 'enemy' : 'player') : u.side);
const fighters = (s: BattleState, side: Side) => s.units.filter((u) => trueSide(u) === side && u.lifetime === undefined);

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

export function createBattle(opts: {
  width: number;
  height: number;
  blocked: [number, number][];
  units: UnitSpec[];
  items?: Record<string, number>;
  reinforcements?: { round: number; units: UnitSpec[] }[];
  hazard?: number;
  gloom?: boolean;
  /** Ambush: the enemy side gets +5 on initiative. */
  enemyFirst?: boolean;
  /** Seed for the initiative rolls. Without one everyone gets a flat 10 and acts in listed order, party first. */
  seed?: number;
}): BattleState {
  const rng = opts.seed === undefined ? null : new Rng(opts.seed);
  const units: Unit[] = opts.units.map((u, i) => {
    const roll = rng ? rng.int(1, 20) : 10;
    const bonus = (rng ? (u.saves?.dex ?? 0) : 0) + (opts.enemyFirst && u.side === 'enemy' ? AMBUSH_INITIATIVE : 0);
    return {
      ...u,
      hp: Math.min(u.maxHp, u.hp ?? u.maxHp),
      wp: u.willpower ?? 0,
      moveLeft: u.move,
      acted: false,
      bonusUsed: false,
      cooldowns: {},
      statuses: {},
      initiative: roll + bonus,
      // Sort key: initiative, then the party on ties, then the order they were listed in.
      init: (roll + bonus) * 1000 + (u.side === 'player' ? 500 : 0) + (499 - i),
    };
  });
  if (!units.some((u) => u.side === 'player') || !units.some((u) => u.side === 'enemy')) throw new Error('A battle needs both sides');
  const first = [...units].sort((a, b) => b.init - a.init)[0]!;
  return {
    width: opts.width,
    height: opts.height,
    blocked: opts.blocked.map(([x, y]) => [x, y]),
    units,
    wands: [],
    activeId: first.id,
    round: 1,
    result: null,
    log: [],
    spawned: 0,
    items: { ...(opts.items ?? {}) },
    reinforcements: opts.reinforcements ?? [],
    ...(opts.hazard ? { hazard: opts.hazard } : {}),
    ...(opts.gloom ? { gloom: true } : {}),
  };
}

const fresh = (u: UnitSpec, init: number): Unit => ({
  ...u,
  initiative: 0,
  init,
  hp: Math.min(u.maxHp, u.hp ?? u.maxHp),
  wp: u.willpower ?? 0,
  moveLeft: u.move,
  acted: false,
  bonusUsed: false,
  cooldowns: {},
  statuses: {},
});

/** Put new foes on the field: on their own tile if free, otherwise the nearest free tile. */
function arrive(s: BattleState, specs: UnitSpec[]): { state: BattleState; ids: string[] } {
  let state = s;
  const ids: string[] = [];
  for (const spec of specs) {
    let spot: [number, number] | null = isFree(state, spec.x, spec.y) ? [spec.x, spec.y] : null;
    for (let d = 1; !spot && d < Math.max(state.width, state.height); d++) {
      for (let dx = -d; dx <= d && !spot; dx++) {
        for (let dy = -d; dy <= d && !spot; dy++) {
          if (Math.abs(dx) + Math.abs(dy) === d && isFree(state, spec.x + dx, spec.y + dy)) spot = [spec.x + dx, spec.y + dy];
        }
      }
    }
    if (!spot) continue;
    // Late arrivals act at the end of the round.
    const last = Math.min(...state.units.map((u) => u.init)) - 1;
    state = { ...state, units: [...state.units, fresh({ ...spec, x: spot[0], y: spot[1] }, last)] };
    ids.push(spec.id);
  }
  return { state, ids };
}

export function currentUnit(s: BattleState): Unit {
  const u = byId(s, s.activeId);
  if (!u) throw new Error(`Active unit ${s.activeId} missing`);
  return u;
}

function assertActive(s: BattleState, id: string): Unit {
  if (s.result) throw new Error('The battle is over');
  const u = currentUnit(s);
  if (u.id !== id) throw new Error(`It is not ${id}'s turn`);
  return u;
}

/** Statuses that hold a unit where it stands. */
const HELD: StatusId[] = ['bound', 'dancing', 'frozen', 'hoisted', 'roped', 'rooted'];

/** Movement a unit gets at the start of its turn. */
export function effectiveMove(u: Unit): number {
  if (HELD.some((k) => u.statuses[k])) return 0;
  const move = u.move + (u.statuses.animagus ? ANIMAGUS_MOVE : 0);
  return u.statuses.slowed ? Math.min(1, move) : move;
}

/** Reach of a strike or spell, cut to 1 tile by blindness. */
function reach(u: Unit, base: number): number {
  return u.statuses.blinded ? Math.min(1, base) : base;
}

export function strikeRange(u: Unit): number {
  return reach(u, u.statuses.disarmed || u.statuses.animagus ? 1 : u.range);
}

export function spellRange(u: Unit, def: SpellDef): number {
  return def.target === 'self' ? 0 : reach(u, def.range + (u.mods?.range ?? 0));
}

/** Tiles the unit could walk to with `steps` (breadth-first, 4-way, no passing through anyone). */
function tilesWithin(s: BattleState, u: Unit, steps: number): [number, number][] {
  const seen = new Set<string>([`${u.x},${u.y}`]);
  const queue: [number, number, number][] = [[u.x, u.y, 0]];
  const out: [number, number][] = [];
  while (queue.length) {
    const [x, y, d] = queue.shift()!;
    if (d >= steps) continue;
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

/** Tiles the unit could walk to on a fresh turn (for AI planning). */
export function walkableTiles(s: BattleState, id: string): [number, number][] {
  const u = byId(s, id);
  return !u || !alive(u) ? [] : tilesWithin(s, u, effectiveMove(u));
}

/** Tiles the unit can still walk to this turn. */
export function reachableTiles(s: BattleState, id: string): [number, number][] {
  const u = byId(s, id);
  return !u || !alive(u) ? [] : tilesWithin(s, u, u.moveLeft);
}

/** Shortest walking path from the unit to (x, y), excluding its own tile. */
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

/** Walk to a tile, spending movement; stepping over your own dropped wand picks it up. */
export function moveUnit(s: BattleState, id: string, x: number, y: number): BattleState {
  const u = assertActive(s, id);
  if (!reachableTiles(s, id).some(([rx, ry]) => rx === x && ry === y)) throw new Error(`${id} cannot reach ${x},${y}`);
  const path = pathTo(s, id, x, y);
  let state = mapUnit(s, id, (v) => ({ ...v, x, y, moveLeft: v.moveLeft - path.length }));
  const wand = s.wands.find((w) => w.owner === id && path.some(([px, py]) => px === w.x && py === w.y));
  if (wand && u.statuses.disarmed) {
    state = { ...state, wands: state.wands.filter((w) => w !== wand) };
    state = mapUnit(state, id, (v) => ({ ...v, statuses: { ...v.statuses, disarmed: undefined } }));
  }
  return state;
}

/** Whether `viewer` may pick `target` out: enemies cannot see a hidden (disguised) unit. */
export function targetable(viewer: Unit, target: Unit): boolean {
  return viewer.side === target.side || !target.statuses.hidden;
}

export function canAttack(s: BattleState, attackerId: string, targetId: string): boolean {
  const a = byId(s, attackerId);
  const t = byId(s, targetId);
  return (
    !!a && !!t && alive(a) && alive(t) && !a.acted && !a.statuses.frightened && !a.statuses.hoisted && !a.statuses.roped &&
    a.side !== t.side && targetable(a, t) &&
    manhattan(a.x, a.y, t.x, t.y) <= strikeRange(a)
  );
}

/** Why a spell cannot be cast right now, or null if it can. */
export function castProblem(s: BattleState, casterId: string, spellId: string, targetId: string): string | null {
  const c = byId(s, casterId);
  const t = byId(s, targetId);
  if (!c || !alive(c)) return 'caster is down';
  if (!c.spells?.includes(spellId)) return `${casterId} does not know ${spellId}`;
  if ((c.cooldowns[spellId] ?? 0) > 0) return `${spellId} is on cooldown`;
  const def = spell(spellId);
  // House-elf magic needs no wand and no words.
  if (c.statuses.disarmed && !def.wandless) return `${casterId} is disarmed`;
  if (c.statuses.silenced && !def.wandless) return `${casterId} is silenced`;
  if (c.statuses.animagus) return `${casterId} is in animal form`;
  if (spellCost(def) === 'action' && (c.acted || c.statuses.frightened)) return 'no action left';
  if (spellCost(def) === 'bonus' && (c.bonusUsed || noBonus(c))) return 'no bonus action left';
  if (!t) return 'no target';
  if (def.target === 'self') return t.id === c.id ? null : 'only on yourself';
  if (def.target === 'fallen') {
    // Rennervate: a fallen ally, or one who is Stunned or turned to stone.
    const asleep = alive(t) && (!!t.statuses.stunned || !!t.statuses.petrified);
    if (t.side !== c.side || (alive(t) && !asleep) || t.lifetime !== undefined) return 'target must be a fallen ally';
  } else if (def.target === 'any') {
    if (!alive(t)) return 'no living target';
    if (!targetable(c, t)) return `${targetId} cannot be seen`;
  } else {
    if (!alive(t)) return 'no living target';
    const friendly = t.side === c.side;
    if (def.target === 'enemy' && friendly) return 'target must be an enemy';
    if (def.target === 'ally' && !friendly) return 'target must be an ally';
    if (!targetable(c, t)) return `${targetId} cannot be seen`;
  }
  if (manhattan(c.x, c.y, t.x, t.y) > spellRange(c, def)) return `${targetId} is out of range`;
  return null;
}

/** Slowed, in agony or dazzled by fireworks: no bonus action. */
export const noBonus = (u: Unit) => !!(u.statuses.slowed || u.statuses.agony || u.statuses.dazzled);

function withResult(s: BattleState): BattleState {
  if (s.result) return s;
  if (!fighters(s, 'enemy').some(alive)) return { ...s, result: 'won' };
  if (!fighters(s, 'player').some(alive)) return { ...s, result: 'lost' };
  return s;
}

/** Another unit of the attacker's side stands next to the target. */
function flanked(s: BattleState, attacker: Unit, target: Unit): boolean {
  return s.units.some(
    (u) => alive(u) && u.side === attacker.side && u.id !== attacker.id && manhattan(u.x, u.y, target.x, target.y) === 1,
  );
}

/**
 * Damage after every modifier: flanking, exposed (stunned) or stone targets,
 * broken armour, weaknesses, Dementor-style immunity and boons. Shared by the
 * rules, the UI previews and enemy intents so they always agree.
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
  if (attacker.statuses.hidden) {
    // Striking from a disguise catches them off guard.
    damage += FLANK_DAMAGE;
    bonuses.push('ambush');
  }
  if (target.statuses.frozen && damage > 0) {
    damage += SHATTER_DAMAGE;
    bonuses.push('shatter');
  }
  if (attacker.statuses.enraged) {
    damage += ENRAGE_DAMAGE;
    bonuses.push('enraged');
  }
  if (target.statuses.sundered) {
    damage += SUNDER_DAMAGE;
    bonuses.push('sundered');
  }
  if (!spellId && target.mods?.enemyAttack) damage = Math.max(1, damage + target.mods.enemyAttack);
  if (target.statuses.stunned) {
    damage += EXPOSED_DAMAGE;
    bonuses.push('exposed');
  }
  if (target.statuses.petrified) {
    damage = Math.ceil(damage / 2);
    bonuses.push('stone');
  }
  const mult = spellId ? (target.weakTo?.[spellId] ?? 1) : 1;
  if (mult !== 1) {
    damage = Math.max(1, Math.round(damage * mult));
    if (mult > 1) bonuses.push('weak');
  }
  if (target.onlyHurtBy && !(spellId && target.onlyHurtBy.includes(spellId)) && damage > 1) {
    // Dementors cannot really be hurt, only held back: everything but a Patronus does half.
    damage = Math.ceil(damage / 2);
    bonuses.push('resisted');
  }
  return { damage: Math.max(0, damage), bonuses };
}

/** What a basic strike is right now: wand jinx, punch (disarmed) or bite (Padfoot). */
export function strikeDice(u: Unit): string {
  return u.statuses.animagus ? BITE : u.statuses.disarmed ? PUNCH : u.damage;
}

export function strikeDamage(s: BattleState, attackerId: string, targetId: string): { damage: number; bonuses: Bonus[] } {
  const a = byId(s, attackerId)!;
  const t = byId(s, targetId)!;
  return finalDamage(s, a, t, averageOf(strikeDice(a)), null);
}

/** Basic strike: always lands for average damage plus bonuses. Uses the action. */
export function attack(
  s: BattleState,
  rng: Rng,
  attackerId: string,
  targetId: string,
): { state: BattleState; outcome: AttackOutcome } {
  const a = assertActive(s, attackerId);
  if (!canAttack(s, attackerId, targetId)) throw new Error(`${attackerId} cannot strike ${targetId}`);
  const fumbled = !!a.statuses.confused && chance(rng, 0.5);
  const { damage, bonuses } = fumbled ? { damage: 0, bonuses: ['fumbled' as Bonus] } : strikeDamage(s, attackerId, targetId);
  let state = wound(s, targetId, damage);
  state = mapUnit(state, attackerId, (u) => ({ ...u, acted: true, statuses: { ...u.statuses, hidden: undefined } }));
  const stray = fumbled ? strayHit(state, rng, a, averageOf(strikeDice(a))) : undefined;
  if (stray) state = stray.state;
  state = withResult(state);
  const outcome: AttackOutcome = {
    attackerId,
    targetId,
    damage,
    bonuses,
    downed: !alive(byId(state, targetId)!),
    punch: !!a.statuses.disarmed && !a.statuses.animagus,
    fumbled,
    ...(stray ? { stray: stray.hit } : {}),
  };
  return { state, outcome };
}

/** Damage that wakes the Stunned and shatters the Frozen. */
function wound(s: BattleState, id: string, damage: number, pierce = false): BattleState {
  if (damage <= 0) return s;
  return mapUnit(s, id, (u) => {
    const hurtU = hurt(u, damage, pierce);
    return { ...hurtU, statuses: { ...hurtU.statuses, stunned: undefined, frozen: undefined } };
  });
}

/** A fumble goes astray into someone standing next to the muddled unit. */
function strayHit(s: BattleState, rng: Rng, from: Unit, base: number): { state: BattleState; hit: { unitId: string; damage: number; downed: boolean } } | undefined {
  const near = s.units.filter((u) => alive(u) && u.id !== from.id && manhattan(u.x, u.y, from.x, from.y) === 1);
  if (!near.length || base <= 0) return undefined;
  const v = near[rng.int(0, near.length - 1)]!;
  const state = wound(s, v.id, base);
  return { state, hit: { unitId: v.id, damage: base, downed: !alive(byId(state, v.id)!) } };
}

/** Everyone a spell aimed at `target` reaches: the target plus, for area spells, everyone nearby. */
export function spellTargets(s: BattleState, caster: Unit, def: SpellDef, target: Unit): Unit[] {
  if (!def.area) return [target];
  if (def.area === 'line') {
    // A gale down the line from the caster through the target.
    const dx = Math.sign(target.x - caster.x);
    const dy = dx !== 0 && Math.abs(target.x - caster.x) >= Math.abs(target.y - caster.y) ? 0 : Math.sign(target.y - caster.y);
    const [sx, sy] = dy === 0 ? [dx, 0] : [0, dy];
    const out: Unit[] = [];
    for (let i = 1; i <= def.range; i++) {
      const u = unitAt(s, caster.x + sx * i, caster.y + sy * i);
      if (u) out.push(u);
    }
    // Farthest first, so a push does not jam against the next in line.
    out.reverse();
    return out.some((u) => u.id === target.id) ? out : [target, ...out];
  }
  const friendsOnly = def.kind === 'ward' || def.kind === 'heal';
  return s.units.filter((u) => {
    if (u.id === target.id) return true;
    if (!alive(u) || manhattan(u.x, u.y, target.x, target.y) > (def.area as number)) return false;
    // Wards and healing only touch friends; blasts hit whoever is standing there.
    return friendsOnly ? u.side === caster.side : true;
  });
}

function baseDamage(c: Unit, def: SpellDef, empower: number): number {
  if (!def.damage) return 0;
  return (def.gamble ? maximumOf(def.damage) : averageOf(def.damage)) + (c.mods?.damage ?? 0) + empower * EMPOWER_DAMAGE;
}

/** What a spell would do to each unit it reaches, without rolling: for previews and AI plans. */
export function previewHits(s: BattleState, casterId: string, spellId: string, targetId: string, empower = 0): Hit[] {
  const c = byId(s, casterId)!;
  const t = byId(s, targetId)!;
  const def = spell(spellId);
  const rubble = def.effects?.find((e) => e.type === 'rubble');
  return spellTargets(s, c, def, t).map((u) => {
    const hit: Hit = { unitId: u.id, damage: 0, healed: 0, shield: 0, statuses: [], bonuses: [], downed: false };
    // 'any' spells only hurt foes: Diffindo on a friend just cuts the ropes.
    if (def.damage && !(def.target === 'any' && u.side === c.side) && reaches(def.damageWhen, c, u, spellId)) {
      let base = baseDamage(c, def, empower);
      if (rubble?.type === 'rubble' && nextToRubble(s, u)) {
        // Ron's trick: the bigger they are, the harder their own club lands.
        base += rubble.damage * (isBig(u) ? 2 : 1);
        hit.bonuses.push('rubble');
      }
      const r = finalDamage(s, c, u, base, spellId);
      hit.damage = r.damage;
      hit.bonuses.push(...r.bonuses);
      if (def.effects?.some((e) => e.type === 'pierce')) hit.bonuses.push('pierce');
    }
    if (def.kind === 'heal') {
      // Episkey mends small hurts only: never above half of maximum health.
      const ceiling = def.healCap === 'half' ? Math.max(0, Math.floor(u.maxHp / 2) - u.hp) : u.maxHp - u.hp;
      hit.healed = Math.min(averageOf(def.amount!) + empower * EMPOWER_HEAL, ceiling);
    }
    if (def.kind === 'ward') hit.shield = Number(def.amount) + empower * EMPOWER_HEAL;
    for (const e of def.effects ?? []) if (e.type === 'status' && reaches(e.when, c, u, spellId)) hit.statuses.push(e.status);
    const kill = def.effects?.find((e) => e.type === 'kill');
    if (kill?.type === 'kill' && alive(u) && reaches(kill.when, c, u, spellId)) hit.damage = u.boss || u.id === 'player' ? Math.min(u.hp, Math.ceil(u.maxHp * kill.bossFraction)) : u.hp;
    hit.downed = alive(u) && hit.damage >= u.hp;
    return hit;
  });
}

/** Single-number summary of a spell on its main target, for simple previews. */
export function spellPreview(
  s: BattleState,
  casterId: string,
  spellId: string,
  targetId: string,
  empower = 0,
): { damage: number; bonuses: Bonus[]; healed: number; shield: number; gamble: boolean } {
  const hits = previewHits(s, casterId, spellId, targetId, empower);
  const main = hits.find((h) => h.unitId === targetId) ?? hits[0]!;
  return { damage: main.damage, bonuses: main.bonuses, healed: main.healed, shield: main.shield, gamble: !!spell(spellId).gamble };
}

/**
 * Cast a known spell, optionally spending willpower to empower it. Ordinary
 * spells always land. Risky (gamble) spells roll a d20, against AC for attack
 * spells or the target's save for save spells, and land at full power or not
 * at all. A target under Protego turns harmful spells back on the caster.
 * Uses the action or bonus action and starts the cooldown; the turn goes on.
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
  if (!Number.isInteger(empower) || empower < 0 || empower > c.wp) throw new Error(`Cannot spend ${empower} willpower`);
  const def = spell(spellId);
  const harmful = def.target === 'enemy';
  const outcome: CastOutcome = {
    casterId,
    targetId,
    spellId,
    gamble: !!def.gamble,
    landed: true,
    reflected: false,
    hits: [],
    empower,
    damage: 0,
    healed: 0,
    shield: 0,
    downed: false,
  };
  const cooldown = def.oncePerBattle ? ONCE : Math.max(1, def.cooldown + (c.mods?.cooldown ?? 0));
  // The party pays for every Unforgivable in honour once the fight is over.
  const stained = def.unforgivable && c.side === 'player' ? { dishonour: (s.dishonour ?? 0) + 1 } : {};
  let state = mapUnit({ ...s, ...stained }, casterId, (u) => ({
    ...u,
    wp: u.wp - empower,
    acted: u.acted || spellCost(def) === 'action',
    bonusUsed: u.bonusUsed || spellCost(def) === 'bonus',
    cooldowns: { ...u.cooldowns, [spellId]: cooldown },
    // Devil's Snare holds tighter the more you fight it.
    statuses: u.statuses.rooted ? { ...u.statuses, rooted: u.statuses.rooted + 1 } : u.statuses,
  }));
  // Attacking gives a disguise away, once the blow has landed.
  const unmask = (st: BattleState) => (harmful ? mapUnit(st, casterId, (u) => ({ ...u, statuses: { ...u.statuses, hidden: undefined } })) : st);

  if (c.statuses.confused && chance(rng, 0.5)) {
    // Muddled: the spell fizzles and may go astray, but the action and cooldown are spent.
    outcome.landed = false;
    outcome.fumbled = true;
    const stray = harmful ? strayHit(state, rng, c, def.damage ? averageOf(def.damage) : 0) : undefined;
    if (stray) {
      state = stray.state;
      outcome.stray = stray.hit;
    }
    return { state: withResult(unmask(state)), outcome };
  }

  let aim = byId(state, targetId)!;
  // Protego cannot stop an Unforgivable Curse.
  if (harmful && aim.statuses.reflecting && !def.unforgivable) {
    // Protego: the spell bounces back and the shield charm is spent.
    state = mapUnit(state, aim.id, (u) => ({ ...u, statuses: { ...u.statuses, reflecting: undefined } }));
    outcome.reflected = true;
    aim = byId(state, casterId)!;
  }

  if (def.gamble) {
    const save = def.kind === 'save';
    const roll = rollD20(rng);
    // Felix Felicis: the caster's attack becomes a natural 20, or the target's save does.
    const luckyOne = save ? aim : byId(state, casterId)!;
    if (luckyOne.statuses.lucky) {
      roll.kept = 20;
      roll.rolls = [20];
      state = mapUnit(state, luckyOne.id, (u) => ({ ...u, statuses: { ...u.statuses, lucky: undefined } }));
    }
    const modifier = save ? (aim.saves?.[def.save!] ?? 0) : (c.spellAttack ?? 0);
    const dc = save ? (c.saveDc ?? 12) : aim.ac;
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
    if (!outcome.landed && def.ricochet) {
      // Confringo: the blast bounces off and hits someone near the caster.
      const near = state.units.filter((u) => alive(u) && u.id !== casterId && u.id !== aim.id && manhattan(u.x, u.y, c.x, c.y) <= 2);
      if (near.length) {
        const v = near[rng.int(0, near.length - 1)]!;
        const dmg = averageOf(def.damage ?? '0');
        state = wound(state, v.id, dmg);
        outcome.stray = { unitId: v.id, damage: dmg, downed: !alive(byId(state, v.id)!) };
      }
    }
  }

  if (outcome.landed) {
    const caster = byId(state, casterId)!;
    const pierce = !!def.unforgivable || !!def.effects?.some((e) => e.type === 'pierce');
    for (const preview of previewHits(state, casterId, spellId, aim.id, empower)) {
      // Avada Kedavra's toll is dealt by its effect, not as ordinary damage.
      const kill = !!def.effects?.some((e) => e.type === 'kill');
      const hit: Hit = { ...preview, damage: kill ? 0 : preview.damage, statuses: [], bonuses: [...preview.bonuses], downed: false };
      if (outcome.reflected) hit.bonuses.push('reflected');
      if (hit.damage) state = wound(state, hit.unitId, hit.damage, pierce);
      if (hit.healed) state = mapUnit(state, hit.unitId, (u) => ({ ...u, hp: u.hp + hit.healed }));
      if (hit.shield) {
        state = mapUnit(state, hit.unitId, (u) => ({ ...u, statuses: { ...u.statuses, shield: (u.statuses.shield ?? 0) + hit.shield } }));
      }
      for (const e of def.effects ?? []) {
        if (e.type !== 'summon') state = applyEffect({ state, caster, rng, hit, spellId }, e);
      }
      hit.downed = !alive(byId(state, hit.unitId)!) && !hit.revived;
      outcome.hits.push(hit);
    }
    const summon = def.effects?.find((e) => e.type === 'summon');
    if (summon?.type === 'summon') {
      const r = summonSnake(state, caster, aim, summon.turns, 'Snake');
      state = r.state;
      outcome.summoned = r.id;
    }
  }

  state = unmask(state);
  outcome.damage = outcome.hits.reduce((n, h) => n + h.damage, 0);
  outcome.healed = outcome.hits.reduce((n, h) => n + h.healed, 0);
  outcome.shield = outcome.hits.reduce((n, h) => n + h.shield, 0);
  outcome.downed = outcome.hits.some((h) => h.downed);
  return { state: withResult(state), outcome };
}

/** Anything left to do this turn? Lets the UI end turns on its own. */
export function canStillAct(s: BattleState, id: string): boolean {
  const u = byId(s, id);
  if (!u || !alive(u) || s.result) return false;
  if (u.moveLeft > 0 && reachableTiles(s, id).length > 0) return true;
  if (s.units.some((v) => canAttack(s, id, v.id))) return true;
  return (u.spells ?? []).some((sp) => s.units.some((v) => castProblem(s, id, sp, v.id) === null));
}

/** Conditions that hamper the unit's own turn wear off when that turn ends. */
const END_OF_TURN: (keyof Unit['statuses'])[] = [
  'slowed', 'bound', 'frightened', 'blinded', 'silenced', 'sundered', 'dancing', 'hidden', 'animagus', 'steadfast', 'confused',
  'frozen', 'prone', 'hoisted', 'warded', 'rooted', 'roped', 'imperius', 'dazzled',
];
/** Incarcerous: beat this with d20 + Strength to slip the ropes. */
export const STRUGGLE_DC = 12;
export const AGONY_DAMAGE = 3;
export const BATS_DAMAGE = 1;
export const PRONE_MOVE = 2;

/** At half health a phase-two boss throws off every jinx, flies into a rage and calls for help. */
function secondPhase(s: BattleState, u: Unit, log: TurnEvent[]): { state: BattleState; unit: Unit } {
  if (!u.phaseAdds || u.phased || !alive(u) || u.hp > u.maxHp / 2) return { state: s, unit: u };
  const statuses = Object.fromEntries(Object.entries(u.statuses).filter(([k]) => !HARMFUL.includes(k as StatusId)));
  const unit: Unit = { ...u, phased: true, statuses: { ...statuses, steadfast: 2, enraged: 99 } };
  const { state, ids } = arrive(mapUnit(s, u.id, () => unit), u.phaseAdds);
  log.push({ type: 'phase', unitId: u.id, summoned: ids });
  return { state, unit };
}

function endOfTurn(u: Unit): Unit {
  const statuses = { ...u.statuses };
  for (const k of END_OF_TURN) {
    const n = statuses[k];
    statuses[k] = n && n > 1 ? n - 1 : undefined;
  }
  return { ...u, statuses };
}

/**
 * Pass to the other side's next living unit (or stay on this side if the other
 * has none). At the start of a unit's turn: willpower recovers by 1, cooldowns
 * tick, movement and actions refresh, fire, bleeding and auras hurt, a lost wand
 * may fly back, dancers stumble, summons fade, and stunned or stone units lose the turn.
 */
export function endTurn(s: BattleState, rng?: Rng): BattleState {
  if (s.result) throw new Error('The battle is over');
  let state = mapUnit({ ...s, log: [] }, s.activeId, endOfTurn);
  const log: TurnEvent[] = [];
  for (let safety = 0; safety < 64; safety++) {
    const before = state.round;
    state = advance(state);
    if (state.round > before && state.hazard) {
      // The Dark Mark burns over the field: everyone on the party's side is hurt.
      const burn = state.hazard;
      for (const v of state.units) {
        if (v.side !== 'player' || !alive(v)) continue;
        const hit = hurt(v, burn);
        state = mapUnit(state, v.id, () => hit);
        log.push({ type: 'hazard', unitId: v.id, damage: burn, downed: !alive(hit) });
      }
      state = withResult(state);
      if (state.result) return { ...state, log };
    }
    if (state.round > before) {
      // A new round: anyone due Apparates in now.
      const due = state.reinforcements.filter((r) => r.round <= state.round);
      if (due.length) {
        const r = arrive({ ...state, reinforcements: state.reinforcements.filter((x) => x.round > state.round) }, due.flatMap((x) => x.units));
        state = r.state;
        for (const id of r.ids) log.push({ type: 'arrive', unitId: id });
      }
    }
    let u = currentUnit(state);
    ({ state, unit: u } = secondPhase(state, u, log));
    const cooldowns = Object.fromEntries(
      Object.entries(u.cooldowns).map(([k, v]) => [k, Math.max(0, v - 1)]).filter(([, v]) => (v as number) > 0),
    );
    // Dementor gloom: the party only finds new resolve every other round.
    const regen = state.gloom && u.side === 'player' && state.round % 2 === 1 ? 0 : 1;
    u = { ...u, cooldowns, wp: Math.min(u.willpower ?? 0, u.wp + regen), acted: false, bonusUsed: false };
    u = { ...u, statuses: { ...u.statuses, reflecting: undefined } };
    const ticking = [
      ['burning', BURN_DAMAGE, 'burn'],
      ['bleeding', BLEED_DAMAGE, 'bleed'],
      ['agony', AGONY_DAMAGE, 'agony'],
      ['bats', BATS_DAMAGE, 'bats'],
    ] as const;
    for (const [key, dmg, type] of ticking) {
      if (!u.statuses[key]) continue;
      u = hurt(u, dmg);
      u = { ...u, statuses: { ...u.statuses, [key]: u.statuses[key]! > 1 ? u.statuses[key]! - 1 : undefined } };
      log.push({ type, unitId: u.id, damage: dmg, downed: !alive(u) });
    }
    if (u.statuses.cursed && alive(u)) {
      // Sectumsempra: the wound does not close by itself.
      u = hurt(u, BLEED_DAMAGE);
      log.push({ type: 'cursed', unitId: u.id, damage: BLEED_DAMAGE, downed: !alive(u) });
    }
    if (u.statuses.roped && alive(u) && rng && rng.int(1, 20) + (u.saves?.str ?? 0) >= STRUGGLE_DC) {
      u = { ...u, statuses: { ...u.statuses, roped: undefined } };
      log.push({ type: 'freed', unitId: u.id });
    }
    for (const src of state.units) {
      if (!src.aura || !alive(src) || src.side === u.side || !alive(u) || u.statuses.warded) continue;
      if (manhattan(src.x, src.y, u.x, u.y) > src.aura.range) continue;
      u = hurt(u, src.aura.damage);
      log.push({ type: 'aura', unitId: u.id, sourceId: src.id, damage: src.aura.damage, downed: !alive(u) });
    }
    if (u.statuses.disarmed) {
      const left = u.statuses.disarmed - 1;
      if (left <= 0) {
        // The wand flies back to its owner's hand.
        state = { ...state, wands: state.wands.filter((w) => w.owner !== u.id) };
        u = { ...u, statuses: { ...u.statuses, disarmed: undefined, steadfast: 2 } };
        log.push({ type: 'wandBack', unitId: u.id });
      } else {
        u = { ...u, statuses: { ...u.statuses, disarmed: left } };
      }
    }
    if (u.lifetime !== undefined) {
      const lifetime = u.lifetime - 1;
      u = { ...u, lifetime };
      if (lifetime <= 0 && alive(u)) {
        u = { ...u, hp: 0 };
        log.push({ type: 'vanish', unitId: u.id });
      }
    }
    u = { ...u, moveLeft: Math.max(0, effectiveMove(u) - (u.statuses.prone ? PRONE_MOVE : 0)) };
    if (alive(u) && u.statuses.dancing && rng) {
      const { path, bumped } = stumble(mapUnit(state, u.id, () => u), u, rng);
      if (path.length) {
        const [x, y] = path[path.length - 1]!;
        u = { ...u, x, y };
        log.push({ type: 'dance', unitId: u.id, path });
      }
      if (bumped) {
        // Danced into someone: both go down.
        u = { ...u, statuses: { ...u.statuses, prone: 1 } };
        state = mapUnit(state, bumped, (v) => ({ ...v, statuses: { ...v.statuses, prone: Math.max(1, v.statuses.prone ?? 0) } }));
        log.push({ type: 'bump', unitId: u.id, otherId: bumped });
      }
    }
    const locked = alive(u) && (!!u.statuses.stunned || !!u.statuses.petrified);
    if (locked) {
      const key = u.statuses.stunned ? 'stunned' : 'petrified';
      const still = u.statuses[key]! > 1 ? u.statuses[key]! - 1 : undefined;
      // Losing a turn makes you steadfast once it wears off.
      u = { ...u, statuses: { ...u.statuses, [key]: still, steadfast: still ? u.statuses.steadfast : 2 } };
      log.push({ type: 'stunned', unitId: u.id });
    }
    state = withResult(mapUnit(state, u.id, () => u));
    if (state.result) return { ...state, log };
    if (alive(u) && !locked) return { ...state, log };
  }
  throw new Error('No unit could take a turn');
}

/** Initiative order, highest first: everyone who is standing. */
export function turnOrder(s: BattleState): Unit[] {
  return s.units.filter(alive).sort((a, b) => b.init - a.init);
}

/** Hand the turn to the next living unit in initiative order; after the last one a new round starts. */
function advance(s: BattleState): BattleState {
  const order = turnOrder(s);
  if (!order.length) throw new Error('No living unit to act');
  const current = currentUnit(s).init;
  const next = order.find((u) => u.init < current);
  return next ? { ...s, activeId: next.id } : { ...s, round: s.round + 1, activeId: order[0]!.id };
}

/** The tile of a unit's dropped wand, if it lost one. */
export function wandOf(s: BattleState, id: string): [number, number] | undefined {
  const w = s.wands.find((v) => v.owner === id);
  return w ? [w.x, w.y] : undefined;
}
