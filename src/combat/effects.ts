import { spell, type Effect, type When } from '../content/spells';
import type { Rng } from '../core/rng';
import type { BattleState, Bonus, Hit, StatusId, Unit } from './types';

/** Conditions Finite Incantatem and Constant Vigilance remove. A lost wand has to be fetched. */
export const HARMFUL: StatusId[] = [
  'stunned', 'petrified', 'silenced', 'slowed', 'bound', 'frightened', 'blinded', 'sundered', 'dancing', 'burning', 'bleeding', 'confused',
  'frozen', 'prone', 'hoisted', 'agony', 'bats', 'rooted', 'roped', 'dazzled',
];
/** Conditions that leave a unit unable to hold on to its wand. */
export const HELPLESS: StatusId[] = ['stunned', 'petrified', 'bound', 'hoisted', 'roped', 'frozen', 'rooted'];
/** Conditions a steadfast unit shrugs off. */
const LOCKS: StatusId[] = ['stunned', 'petrified'];

export const COLLISION_DAMAGE = 2;
/** Glacius: a hit on a frozen unit shatters the ice for this much more. */
export const SHATTER_DAMAGE = 4;
export const SNAKE_HP = 8;

export const manhattan = (ax: number, ay: number, bx: number, by: number) => Math.abs(ax - bx) + Math.abs(ay - by);
export const alive = (u: Unit) => u.hp > 0;
export const byId = (s: BattleState, id: string) => s.units.find((u) => u.id === id);

export function mapUnit(s: BattleState, id: string, fn: (u: Unit) => Unit): BattleState {
  return { ...s, units: s.units.map((u) => (u.id === id ? fn(u) : u)) };
}

export function unitAt(s: BattleState, x: number, y: number): Unit | undefined {
  return s.units.find((u) => alive(u) && u.x === x && u.y === y);
}

export function inField(s: BattleState, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < s.width && y < s.height;
}

export function isRock(s: BattleState, x: number, y: number): boolean {
  return s.blocked.some(([bx, by]) => bx === x && by === y);
}

export function isFree(s: BattleState, x: number, y: number): boolean {
  return inField(s, x, y) && !isRock(s, x, y) && !unitAt(s, x, y);
}

/** Giants, Inferi kings and the villains bosses are built around: too big to drop with one Stunner. */
export const isBig = (u: Unit) => (u.size ?? 1) >= 1.3 || !!u.boss;

/** Spiders to Arania Exumai, Dementors to the Patronus. */
export const weakTo = (u: Unit, spellId: string) => (u.weakTo?.[spellId] ?? 1) > 1 || !!u.onlyHurtBy?.includes(spellId);

/** Whether an effect limited by `when` reaches this target. */
export function reaches(when: When | undefined, caster: Unit, t: Unit, spellId: string): boolean {
  switch (when) {
    case undefined:
      return true;
    case 'ally':
      return t.side === caster.side;
    case 'enemy':
      return t.side !== caster.side;
    case 'weak':
      return weakTo(t, spellId);
    case 'notWeak':
      return !weakTo(t, spellId);
    case 'fearsome':
      return !!t.aura;
    case 'notFearsome':
      return !t.aura;
    case 'big':
      return isBig(t);
  }
}

/** People carry wands; beasts, Dementors and Inferi do not. */
export const hasWand = (u: Unit) => !!u.spells?.length && !u.lifetime;

/** Damage goes through the shield first, unless the spell pierces it. */
export function hurt(u: Unit, amount: number, pierce = false): Unit {
  const shield = pierce ? 0 : (u.statuses.shield ?? 0);
  const absorbed = Math.min(shield, amount);
  const statuses = { ...u.statuses, shield: (u.statuses.shield ?? 0) - absorbed || undefined };
  return { ...u, hp: Math.max(0, u.hp - (amount - absorbed)), statuses };
}

/** Wingardium Leviosa: something heavy to drop is lying next to the target. */
export function nextToRubble(s: BattleState, t: Unit): boolean {
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
    const x = t.x + dx!;
    const y = t.y + dy!;
    return !inField(s, x, y) || isRock(s, x, y);
  });
}

/** Straight line away from (or towards) the caster: the axis with the bigger gap. */
function direction(from: Unit, t: Unit): [number, number] {
  const dx = t.x - from.x;
  const dy = t.y - from.y;
  if (dx === 0 && dy === 0) return [1, 0];
  return Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
}

/** Slide `t` up to `tiles` along a direction; reports where it stops and what it hit. */
function slide(s: BattleState, t: Unit, [dx, dy]: [number, number], tiles: number, stopBefore?: Unit) {
  let [x, y] = [t.x, t.y];
  for (let i = 0; i < tiles; i++) {
    if (stopBefore && manhattan(x + dx, y + dy, stopBefore.x, stopBefore.y) === 0) return { to: [x, y] as [number, number], blocked: false };
    if (!isFree(s, x + dx, y + dy)) return { to: [x, y] as [number, number], blocked: true, into: unitAt(s, x + dx, y + dy)?.id };
    x += dx;
    y += dy;
  }
  return { to: [x, y] as [number, number], blocked: false, into: undefined as string | undefined };
}

/** Where a knocked-away wand lands: as far along the line as it can go, else any free tile near the owner. */
function wandLanding(s: BattleState, caster: Unit, t: Unit, distance: number): [number, number] | null {
  const [dx, dy] = direction(caster, t);
  const taken = (x: number, y: number) => s.wands.some((w) => w.x === x && w.y === y);
  for (let d = distance; d >= 1; d--) {
    const x = t.x + dx * d;
    const y = t.y + dy * d;
    if (isFree(s, x, y) && !taken(x, y)) return [x, y];
  }
  for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const) {
    if (isFree(s, t.x + ox, t.y + oy) && !taken(t.x + ox, t.y + oy)) return [t.x + ox, t.y + oy];
  }
  return null;
}

export function chance(rng: Rng, p: number | undefined): boolean {
  return p === undefined || p >= 1 || rng.int(1, 100) <= Math.round(p * 100);
}

export function applyStatus(u: Unit, status: StatusId, turns: number): Unit {
  const statuses = { ...u.statuses, [status]: Math.max(u.statuses[status] ?? 0, turns) };
  // Fire thaws ice and burns roots away.
  if (status === 'burning') {
    statuses.frozen = undefined;
    statuses.rooted = undefined;
  }
  return { ...u, statuses };
}

function strip(u: Unit, list: StatusId[]): Unit {
  return { ...u, statuses: Object.fromEntries(Object.entries(u.statuses).filter(([k]) => !list.includes(k as StatusId))) };
}

export interface EffectContext {
  state: BattleState;
  caster: Unit;
  rng: Rng;
  hit: Hit;
  spellId: string;
}

/**
 * Apply one effect of a spell to the unit in `ctx.hit`. Damage has already been
 * dealt; effects only run on units still standing (except revive).
 */
export function applyEffect(ctx: EffectContext, e: Effect): BattleState {
  const { caster, rng, hit, spellId } = ctx;
  let s = ctx.state;
  const t = byId(s, hit.unitId)!;
  if (!reaches(e.when, caster, t, spellId)) return s;
  if (e.type === 'revive') {
    if (alive(t)) {
      // Rennervate also wakes the Stunned and the Petrified.
      return mapUnit(s, t.id, (u) => strip(u, ['stunned', 'petrified']));
    }
    hit.revived = true;
    hit.healed = e.hp;
    return mapUnit(s, t.id, (u) => ({ ...u, hp: Math.min(u.maxHp, e.hp), statuses: {} }));
  }
  if (!alive(t)) return s;
  const blockedBySteadfast = (id: StatusId | 'disarm') => {
    if (!t.statuses.steadfast || (id !== 'disarm' && !LOCKS.includes(id))) return false;
    if (!hit.bonuses.includes('steadfast')) hit.bonuses.push('steadfast' as Bonus);
    return true;
  };
  switch (e.type) {
    case 'status': {
      if (blockedBySteadfast(e.status) || !chance(rng, e.chance)) return s;
      // A Patronus keeps fear away.
      if (e.status === 'frightened' && t.statuses.warded) return s;
      if (e.twoForBig && isBig(t) && s.dazed?.[t.id] !== s.round) {
        // One Stunner only rocks a giant; a second the same round drops it.
        hit.statuses.push('slowed');
        s = { ...s, dazed: { ...s.dazed, [t.id]: s.round } };
        return mapUnit(s, t.id, (u) => applyStatus(u, 'slowed', 1));
      }
      hit.statuses.push(e.status);
      return mapUnit(s, t.id, (u) => applyStatus(u, e.status, e.turns));
    }
    case 'disarm': {
      const p = e.helpless !== undefined && HELPLESS.some((k) => t.statuses[k]) ? e.helpless : e.chance;
      if (!hasWand(t) || t.statuses.disarmed || blockedBySteadfast('disarm') || !chance(rng, p)) return s;
      const spot = wandLanding(s, caster, t, e.distance);
      if (!spot) return s;
      hit.wandTo = spot;
      hit.statuses.push('disarmed');
      s = { ...s, wands: [...s.wands, { owner: t.id, x: spot[0], y: spot[1] }] };
      return mapUnit(s, t.id, (u) => applyStatus(u, 'disarmed', 2));
    }
    case 'push':
    case 'pull': {
      const dir = direction(caster, t);
      const r = e.type === 'push' ? slide(s, t, dir, e.tiles) : slide(s, t, [-dir[0], -dir[1]] as [number, number], e.tiles, caster);
      if (r.to[0] !== t.x || r.to[1] !== t.y) hit.movedTo = r.to;
      s = mapUnit(s, t.id, (u) => ({ ...u, x: r.to[0], y: r.to[1] }));
      if (e.type === 'push' && e.slam && r.blocked) {
        // Banished into a rock, the edge of the field or another unit.
        hit.bonuses.push('collision');
        hit.damage += e.slam;
        s = mapUnit(s, t.id, (u) => hurt(u, e.slam!));
        if (r.into) {
          hit.collidedWith = r.into;
          s = mapUnit(s, r.into, (u) => hurt(u, e.slam!));
        }
      }
      return s;
    }
    case 'cleanse': {
      const list = e.statuses === 'harmful' ? HARMFUL : e.statuses;
      return mapUnit(s, t.id, (u) => strip(u, list));
    }
    case 'kill': {
      // No counter-curse: anyone dies outright, except a boss or the hero, who are only half-killed.
      const amount = t.boss || t.id === 'player' ? Math.ceil(t.maxHp * e.bossFraction) : t.hp;
      hit.damage += amount;
      hit.bonuses.push('killed');
      return mapUnit(s, t.id, (u) => hurt(u, amount, true));
    }
    case 'allies': {
      const centre = e.around === 'caster' ? byId(s, caster.id)! : t;
      for (const u of s.units) {
        if (!alive(u) || u.side !== caster.side || manhattan(u.x, u.y, centre.x, centre.y) > e.radius) continue;
        if (e.cleanse) s = mapUnit(s, u.id, (v) => strip(v, e.cleanse!));
        if (e.status) s = mapUnit(s, u.id, (v) => applyStatus(v, e.status!, e.turns ?? 1));
      }
      return s;
    }
    case 'reveal': {
      const range = spell(spellId).range;
      for (const u of s.units) {
        if (alive(u) && u.side !== caster.side && u.statuses.hidden && manhattan(u.x, u.y, caster.x, caster.y) <= range) {
          s = mapUnit(s, u.id, (v) => strip(v, ['hidden']));
        }
      }
      return s;
    }
    case 'shatter': {
      const rock = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => [t.x + dx!, t.y + dy!] as [number, number])
        .find(([x, y]) => isRock(s, x, y));
      if (!rock) return s;
      hit.shattered = rock;
      hit.damage += e.damage;
      s = { ...s, blocked: s.blocked.filter(([x, y]) => x !== rock[0] || y !== rock[1]) };
      return mapUnit(s, t.id, (u) => hurt(u, e.damage));
    }
    case 'burst': {
      hit.thrown = [];
      for (const u of s.units) {
        if (!alive(u) || u.id === t.id || manhattan(u.x, u.y, t.x, t.y) !== 1) continue;
        const r = slide(s, u, direction(t, u), e.tiles);
        if (r.to[0] === u.x && r.to[1] === u.y) continue;
        hit.thrown.push({ unitId: u.id, to: r.to });
        s = mapUnit(s, u.id, (v) => ({ ...v, x: r.to[0], y: r.to[1] }));
      }
      return s;
    }
    case 'splash': {
      for (const u of s.units) {
        if (!alive(u) || u.id === t.id || u.side === caster.side || manhattan(u.x, u.y, t.x, t.y) !== 1) continue;
        s = mapUnit(s, u.id, (v) => hurt(v, e.damage));
        (hit.splashed ??= []).push(u.id);
      }
      return s;
    }
    case 'snatch': {
      // Accio Wand: it flies to the caster, so its owner cannot just pick it up.
      if (!s.wands.some((w) => w.owner === t.id)) return s;
      return { ...s, wands: s.wands.filter((w) => w.owner !== t.id) };
    }
    case 'sap': {
      hit.statuses.push('sapped');
      return mapUnit(s, t.id, (u) => {
        const maxHp = Math.max(1, u.maxHp - e.amount);
        return { ...u, maxHp, hp: Math.min(u.hp, maxHp), statuses: { ...u.statuses, sapped: (u.statuses.sapped ?? 0) + e.amount } };
      });
    }
    case 'cooldown': {
      // Obliviate: every spell it knows goes on cooldown.
      return mapUnit(s, t.id, (u) => ({
        ...u,
        cooldowns: Object.fromEntries((u.spells ?? []).map((id) => [id, Math.max(u.cooldowns[id] ?? 0, e.turns + 1)])),
      }));
    }
    case 'summon':
      return s;
    default:
      return s;
  }
}

/** Serpensortia: a snake on the caster's side, next to the target. */
export function summonSnake(s: BattleState, caster: Unit, near: Unit, turns: number, name: string): { state: BattleState; id?: string } {
  const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const;
  const spot = spots.map(([dx, dy]) => [near.x + dx, near.y + dy] as const).find(([x, y]) => isFree(s, x, y));
  if (!spot) return { state: s };
  const id = `summon:snake:${s.spawned + 1}`;
  const snake: Unit = {
    id,
    name,
    side: caster.side,
    x: spot[0],
    y: spot[1],
    maxHp: SNAKE_HP,
    hp: SNAKE_HP,
    ac: 12,
    move: 3,
    attackBonus: 3,
    damage: '1d6+1',
    range: 1,
    icon: 'spell-snake',
    lifetime: turns,
    summoner: caster.id,
    // It acts right after its summoner.
    initiative: caster.initiative,
    init: caster.init - 0.5 - s.spawned * 0.01,
    wp: 0,
    moveLeft: 0,
    acted: true,
    bonusUsed: true,
    cooldowns: {},
    statuses: {},
  };
  return { state: { ...s, spawned: s.spawned + 1, units: [...s.units, snake] }, id };
}

/**
 * Tarantallegra: two random stumbles. Stumbling into someone stops the dance
 * there and knocks both of them over.
 */
export function stumble(s: BattleState, u: Unit, rng: Rng): { path: [number, number][]; bumped?: string } {
  const path: [number, number][] = [];
  let [x, y] = [u.x, u.y];
  for (let i = 0; i < 2; i++) {
    const options = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
      .map(([dx, dy]) => [x + dx, y + dy] as [number, number])
      .filter(([nx, ny]) => inField(s, nx, ny) && !isRock(s, nx, ny) && !path.some(([px, py]) => px === nx && py === ny) && !(nx === u.x && ny === u.y));
    if (!options.length) break;
    const [nx, ny] = options[rng.int(0, options.length - 1)]!;
    const other = unitAt(s, nx, ny);
    if (other) return { path, bumped: other.id };
    [x, y] = [nx, ny];
    path.push([x, y]);
  }
  return { path };
}
