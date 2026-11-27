import { spell } from '../content/spells';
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
  spellPreview,
  strikeDamage,
  walkableTiles,
  type AttackOutcome,
  type BattleState,
  type CastOutcome,
  type Unit,
} from './battle';

export type AiEvent =
  | { type: 'move'; unitId: string; x: number; y: number }
  | { type: 'attack'; outcome: AttackOutcome }
  | { type: 'cast'; outcome: CastOutcome }
  | { type: 'wait'; unitId: string };

/** What an enemy will do on its next turn: shown to the player as an intent. */
export interface Plan {
  unitId: string;
  moveTo?: [number, number];
  action?: { kind: 'strike' | 'cast'; targetId: string; spellId?: string; empower: number; damage: number; healed: number; gamble: boolean };
}

function at(s: BattleState, u: Unit, x: number, y: number): BattleState {
  return { ...s, units: s.units.map((v) => (v.id === u.id ? { ...v, x, y } : v)) };
}

/** Best action standing where `s` puts the unit, scored by damage (kills count double) or healing. */
function bestActionHere(s: BattleState, u: Unit): (Plan['action'] & { score: number }) | null {
  let best: (Plan['action'] & { score: number }) | null = null;
  const consider = (a: Plan['action'] & { score: number }) => {
    if (!best || a.score > best.score) best = a;
  };
  for (const v of s.units) {
    if (!alive(v)) continue;
    if (v.side !== u.side && canAttack(s, u.id, v.id)) {
      const { damage } = strikeDamage(s, u.id, v.id);
      consider({ kind: 'strike', targetId: v.id, empower: 0, damage, healed: 0, gamble: false, score: damage + (damage >= v.hp ? damage : 0) });
    }
    for (const id of u.spells ?? []) {
      if (castProblem(s, u.id, id, v.id) !== null) continue;
      const def = spell(id);
      const empower = def.kind === 'ward' ? 0 : u.wp;
      const p = spellPreview(s, u.id, id, v.id, empower);
      if (def.kind === 'heal') {
        if (v.hp > v.maxHp / 2) continue;
        consider({ kind: 'cast', targetId: v.id, spellId: id, empower, damage: 0, healed: p.healed, gamble: false, score: p.healed });
      } else if (def.kind === 'ward') {
        if (v.id !== u.id || u.hp > u.maxHp * 0.6) continue;
        consider({ kind: 'cast', targetId: v.id, spellId: id, empower: 0, damage: 0, healed: 0, gamble: false, score: p.shield / 2 });
      } else {
        // Risky spells only land about half the time; statuses are worth a little extra.
        const expected = (p.damage + (def.status ? 2 : 0)) * (p.gamble ? 0.5 : 1);
        consider({ kind: 'cast', targetId: v.id, spellId: id, empower, damage: p.damage, healed: 0, gamble: p.gamble, score: expected + (p.damage >= v.hp ? p.damage : 0) });
      }
    }
  }
  return best;
}

/**
 * Plan a turn for `unitId` without rolling anything: act from where it stands
 * if that is worth it, otherwise walk to the tile with the best action, or as
 * close as it can get to the nearest foe.
 */
export function planTurn(s: BattleState, unitId: string): Plan {
  const u = s.units.find((v) => v.id === unitId)!;
  const here = bestActionHere(s, u);
  let bestMove: { x: number; y: number; action: NonNullable<ReturnType<typeof bestActionHere>> } | null = null;
  for (const [x, y] of walkableTiles(s, unitId)) {
    const moved = at(s, u, x, y);
    const a = bestActionHere(moved, moved.units.find((v) => v.id === unitId)!);
    if (a && (!bestMove || a.score > bestMove.action.score)) bestMove = { x, y, action: a };
  }
  const strip = (a: NonNullable<ReturnType<typeof bestActionHere>>): Plan['action'] => {
    const { score: _score, ...rest } = a;
    return rest;
  };
  if (here && (!bestMove || here.score >= bestMove.action.score)) return { unitId, action: strip(here) };
  if (bestMove) return { unitId, moveTo: [bestMove.x, bestMove.y], action: strip(bestMove.action) };

  // Nothing in reach: close in on the nearest foe.
  const foe = s.units
    .filter((v) => alive(v) && v.side !== u.side)
    .sort((a, b) => manhattan(u.x, u.y, a.x, a.y) - manhattan(u.x, u.y, b.x, b.y))[0];
  if (!foe) return { unitId };
  const step = walkableTiles(s, unitId)
    .map(([x, y]) => ({ x, y, d: manhattan(x, y, foe.x, foe.y) }))
    .filter((t) => t.d < manhattan(u.x, u.y, foe.x, foe.y))
    .sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x)[0];
  return step ? { unitId, moveTo: [step.x, step.y] } : { unitId };
}

/** Run the planned turn for the active enemy. */
export function enemyTurn(s: BattleState, rng: Rng): { state: BattleState; events: AiEvent[] } {
  const events: AiEvent[] = [];
  const u = currentUnit(s);
  const plan = planTurn(s, u.id);
  let state = s;
  if (plan.moveTo && !u.moved) {
    state = moveUnit(state, u.id, plan.moveTo[0], plan.moveTo[1]);
    events.push({ type: 'move', unitId: u.id, x: plan.moveTo[0], y: plan.moveTo[1] });
  }
  const a = plan.action;
  if (a?.kind === 'strike') {
    const r = attack(state, rng, u.id, a.targetId);
    return { state: r.state, events: [...events, { type: 'attack', outcome: r.outcome }] };
  }
  if (a?.kind === 'cast') {
    const r = cast(state, rng, u.id, a.spellId!, a.targetId, a.empower);
    return { state: r.state, events: [...events, { type: 'cast', outcome: r.outcome }] };
  }
  if (!plan.moveTo) events.push({ type: 'wait', unitId: u.id });
  return { state: endTurn(state), events };
}

/** Intents for every living enemy, as if each acted now. */
export function enemyIntents(s: BattleState): Plan[] {
  return s.units.filter((u) => alive(u) && u.side === 'enemy').map((u) => planTurn(s, u.id));
}
