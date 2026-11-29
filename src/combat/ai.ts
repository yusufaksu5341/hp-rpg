import { spell, spellCost } from '../content/spells';
import type { Rng } from '../core/rng';
import {
  alive,
  attack,
  canAttack,
  cast,
  castProblem,
  currentUnit,
  endTurn,
  manhattan,
  moveUnit,
  previewHits,
  reachableTiles,
  strikeDamage,
  wandOf,
  type AttackOutcome,
  type BattleState,
  type CastOutcome,
  type StatusId,
  type Unit,
} from './battle';
import { HARMFUL } from './effects';

export type AiEvent =
  | { type: 'move'; unitId: string; x: number; y: number }
  | { type: 'attack'; outcome: AttackOutcome }
  | { type: 'cast'; outcome: CastOutcome }
  | { type: 'wait'; unitId: string };

export interface PlannedAction {
  kind: 'strike' | 'cast';
  targetId: string;
  spellId?: string;
  empower: number;
  damage: number;
  healed: number;
  gamble: boolean;
}

/** What an enemy will do on its next turn: shown to the player as an intent. */
export interface Plan {
  unitId: string;
  moveTo?: [number, number];
  action?: PlannedAction;
}

/** Rough worth of putting a condition on a foe (or taking it off a friend). */
export const STATUS_VALUE: Partial<Record<StatusId, number>> = {
  stunned: 5, petrified: 5, frightened: 4, silenced: 3, bleeding: 4, burning: 3, bound: 2, blinded: 2,
  sundered: 2, dancing: 2, slowed: 1.5, disarmed: 4, reflecting: 3, hidden: 3, animagus: 4, steadfast: 1,
  frozen: 3, prone: 1, hoisted: 3, agony: 5, cursed: 6, warded: 2, bats: 2, sapped: 4, rooted: 2.5, roped: 3,
  imperius: 7, dazzled: 1, confused: 3,
};

function at(s: BattleState, u: Unit, x: number, y: number): BattleState {
  return { ...s, units: s.units.map((v) => (v.id === u.id ? { ...v, x, y } : v)) };
}

/** How good casting `spellId` on `target` is for `u`, or null if it is pointless. */
function scoreCast(s: BattleState, u: Unit, spellId: string, target: Unit): (PlannedAction & { score: number }) | null {
  const def = spell(spellId);
  const empower = def.damage || def.kind === 'heal' ? u.wp : 0;
  const hits = previewHits(s, u.id, spellId, target.id, empower);
  let score = 0;
  for (const h of hits) {
    const v = s.units.find((x) => x.id === h.unitId)!;
    const sign = v.side === u.side ? -1 : 1;
    score += sign * (h.damage + (h.downed ? h.damage : 0));
    for (const st of h.statuses) score += sign * (STATUS_VALUE[st] ?? 1);
  }
  const effects = def.effects ?? [];
  for (const e of effects) {
    if (e.type === 'disarm' && !target.statuses.disarmed) score += e.chance * 4;
    if (e.type === 'push' || e.type === 'pull') score += 0.5;
    if (e.type === 'summon') score += 5;
    if (e.type === 'revive') score += 10;
    if (e.type === 'kill') score += target.hp;
    if (e.type === 'sap') score += e.amount;
    if (e.type === 'cleanse') {
      const list = e.statuses === 'harmful' ? HARMFUL : e.statuses;
      score += list.filter((k) => target.statuses[k]).length * 3;
    }
  }
  if (def.kind === 'heal') {
    const healed = hits[0]?.healed ?? 0;
    if (target.hp > target.maxHp / 2) return null;
    score += healed;
  }
  if (def.kind === 'ward') {
    if (target.hp > target.maxHp * (u.cunning ? 0.85 : 0.6)) return null;
    score += hits.reduce((n, h) => n + h.shield, 0) / 2;
  }
  if (def.target === 'self') {
    // Self charms are worth it once the fight is close or going badly.
    const foeNear = s.units.some((v) => alive(v) && v.side !== u.side && manhattan(u.x, u.y, v.x, v.y) <= 4);
    if (!foeNear && u.hp > u.maxHp * 0.6 && !HARMFUL.some((k) => u.statuses[k])) return null;
  }
  if (def.gamble) score *= 0.55;
  if (score <= 0.5) return null;
  const main = hits.find((h) => h.unitId === target.id) ?? hits[0];
  return {
    kind: 'cast', targetId: target.id, spellId, empower,
    damage: main?.damage ?? 0, healed: main?.healed ?? 0, gamble: !!def.gamble, score,
  };
}

/**
 * Cunning foes (act two) gang up: they prefer the wounded, and the hero who
 * leads the party, so a careless player loses people fast.
 */
function cunningFocus(u: Unit, v: Unit): number {
  if (!u.cunning || v.side === u.side || !alive(v)) return 0;
  return (1 - v.hp / v.maxHp) * 4 + (v.id === 'player' ? 1.5 : 0);
}

/** Best action or bonus action from where `s` puts the unit. */
function bestHere(s: BattleState, u: Unit, cost: 'action' | 'bonus'): (PlannedAction & { score: number }) | null {
  let best: (PlannedAction & { score: number }) | null = null;
  const consider = (a: (PlannedAction & { score: number }) | null) => {
    if (a && (!best || a.score > best.score)) best = a;
  };
  for (const v of s.units) {
    const focus = cunningFocus(u, v);
    if (cost === 'action' && canAttack(s, u.id, v.id)) {
      const { damage } = strikeDamage(s, u.id, v.id);
      consider({ kind: 'strike', targetId: v.id, empower: 0, damage, healed: 0, gamble: false, score: damage + (damage >= v.hp ? damage : 0) + focus });
    }
    for (const id of u.spells ?? []) {
      if (spellCost(spell(id)) !== cost || castProblem(s, u.id, id, v.id) !== null) continue;
      const a = scoreCast(s, u, id, v);
      consider(a && spell(id).target === 'enemy' ? { ...a, score: a.score + focus } : a);
    }
  }
  return best;
}

/**
 * Plan the action half of a turn without rolling anything: act from where it
 * stands if that is worth it, otherwise walk to the tile with the best action,
 * or as close as it can get to the nearest foe.
 */
export function planTurn(s: BattleState, unitId: string): Plan {
  const u = s.units.find((v) => v.id === unitId)!;
  const here = bestHere(s, u, 'action');
  let bestMove: { x: number; y: number; action: PlannedAction & { score: number } } | null = null;
  for (const [x, y] of reachableTiles(s, unitId)) {
    const moved = at(s, u, x, y);
    const a = bestHere(moved, moved.units.find((v) => v.id === unitId)!, 'action');
    if (a && (!bestMove || a.score > bestMove.action.score)) bestMove = { x, y, action: a };
  }
  const strip = ({ score: _score, ...rest }: PlannedAction & { score: number }): PlannedAction => rest;
  if (here && (!bestMove || here.score >= bestMove.action.score)) return { unitId, action: strip(here) };
  if (bestMove) return { unitId, moveTo: [bestMove.x, bestMove.y], action: strip(bestMove.action) };

  // Nothing in reach: close in on the nearest foe it can see.
  const foe = s.units
    .filter((v) => alive(v) && v.side !== u.side && !v.statuses.hidden)
    .sort((a, b) => manhattan(u.x, u.y, a.x, a.y) - manhattan(u.x, u.y, b.x, b.y))[0];
  if (!foe) return { unitId };
  const step = reachableTiles(s, unitId)
    .map(([x, y]) => ({ x, y, d: manhattan(x, y, foe.x, foe.y) }))
    .filter((t) => t.d < manhattan(u.x, u.y, foe.x, foe.y))
    .sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x)[0];
  return step ? { unitId, moveTo: [step.x, step.y] } : { unitId };
}

function run(state: BattleState, rng: Rng, u: Unit, a: PlannedAction, events: AiEvent[]): BattleState {
  if (a.kind === 'strike') {
    const r = attack(state, rng, u.id, a.targetId);
    events.push({ type: 'attack', outcome: r.outcome });
    return r.state;
  }
  const r = cast(state, rng, u.id, a.spellId!, a.targetId, a.empower);
  events.push({ type: 'cast', outcome: r.outcome });
  return r.state;
}

/**
 * Play the active unit's whole turn: fetch a lost wand if it can, move and
 * act, use a bonus action if one is worth it, then pass.
 */
export function enemyTurn(s: BattleState, rng: Rng): { state: BattleState; events: AiEvent[] } {
  const u = currentUnit(s);
  if (!u.statuses.imperius) return playTurn(s, rng);
  // Under the Imperius Curse: the unit fights for the other side this turn.
  const flip = (st: BattleState, side: Unit['side']) => ({ ...st, units: st.units.map((v) => (v.id === u.id ? { ...v, side } : v)) });
  const other = u.side === 'player' ? 'enemy' : 'player';
  const r = playTurn(flip(s, other), rng);
  return { ...r, state: flip(r.state, u.side) };
}

function playTurn(s: BattleState, rng: Rng): { state: BattleState; events: AiEvent[] } {
  const events: AiEvent[] = [];
  let state = s;
  const id = currentUnit(s).id;
  const me = () => state.units.find((v) => v.id === id)!;

  const wand = me().statuses.disarmed ? wandOf(state, id) : undefined;
  if (wand && reachableTiles(state, id).some(([x, y]) => x === wand[0] && y === wand[1])) {
    state = moveUnit(state, id, wand[0], wand[1]);
    events.push({ type: 'move', unitId: id, x: wand[0], y: wand[1] });
  }

  const bonusFirst = bestHere(state, me(), 'bonus');
  // Self charms like Padfoot or a disguise go first so the action can use them.
  if (bonusFirst && spell(bonusFirst.spellId!).target === 'self') state = run(state, rng, me(), bonusFirst, events);

  if (!state.result) {
    const plan = planTurn(state, id);
    if (plan.moveTo && me().moveLeft > 0) {
      state = moveUnit(state, id, plan.moveTo[0], plan.moveTo[1]);
      events.push({ type: 'move', unitId: id, x: plan.moveTo[0], y: plan.moveTo[1] });
    }
    if (plan.action && !state.result) state = run(state, rng, me(), plan.action, events);
  }
  if (!state.result) {
    const bonus = bestHere(state, me(), 'bonus');
    if (bonus) state = run(state, rng, me(), bonus, events);
  }
  if (!events.length) events.push({ type: 'wait', unitId: id });
  return { state: state.result ? state : endTurn(state, rng), events };
}

/** Intents for every living enemy, as if each acted now. */
export function enemyIntents(s: BattleState): Plan[] {
  return s.units.filter((u) => alive(u) && u.side === 'enemy').map((u) => planTurn(s, u.id));
}
