import type { Rng } from '../core/rng';
import {
  alive,
  attack,
  canAttack,
  currentUnit,
  endTurn,
  manhattan,
  moveUnit,
  reachableTiles,
  type AttackOutcome,
  type BattleState,
  type Unit,
} from './battle';

export type AiEvent =
  | { type: 'move'; unitId: string; x: number; y: number }
  | { type: 'attack'; outcome: AttackOutcome }
  | { type: 'wait'; unitId: string };

function nearestFoe(s: BattleState, u: Unit): Unit | undefined {
  return s.units
    .filter((v) => alive(v) && v.side !== u.side)
    .sort((a, b) => manhattan(u.x, u.y, a.x, a.y) - manhattan(u.x, u.y, b.x, b.y) || a.hp - b.hp)[0];
}

/**
 * Simple enemy: attack the nearest foe if in reach; otherwise walk to the
 * reachable tile closest to it, then attack if that brought it in range.
 */
export function enemyTurn(s: BattleState, rng: Rng): { state: BattleState; events: AiEvent[] } {
  const events: AiEvent[] = [];
  const u = currentUnit(s);
  let target = nearestFoe(s, u);
  if (!target) return { state: s, events };

  const tryAttack = (state: BattleState) => {
    const inReach = state.units
      .filter((v) => canAttack(state, u.id, v.id))
      .sort((a, b) => a.hp - b.hp)[0];
    if (!inReach) return null;
    const { state: next, outcome } = attack(state, rng, u.id, inReach.id);
    events.push({ type: 'attack', outcome });
    return next;
  };

  const attacked = tryAttack(s);
  if (attacked) return { state: attacked, events };

  const tiles = reachableTiles(s, u.id);
  const best = tiles
    .map(([x, y]) => ({ x, y, d: manhattan(x, y, target!.x, target!.y) }))
    .filter((t) => t.d < manhattan(u.x, u.y, target!.x, target!.y))
    .sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x)[0];

  let state = s;
  if (best) {
    state = moveUnit(state, u.id, best.x, best.y);
    events.push({ type: 'move', unitId: u.id, x: best.x, y: best.y });
    target = nearestFoe(state, currentUnit(state));
    const after = tryAttack(state);
    if (after) return { state: after, events };
  } else {
    events.push({ type: 'wait', unitId: u.id });
  }
  return { state: endTurn(state), events };
}
