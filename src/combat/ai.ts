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
  reachableTiles,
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

function nearestFoe(s: BattleState, u: Unit): Unit | undefined {
  return s.units
    .filter((v) => alive(v) && v.side !== u.side)
    .sort((a, b) => manhattan(u.x, u.y, a.x, a.y) - manhattan(u.x, u.y, b.x, b.y) || a.hp - b.hp)[0];
}

/** Best action from where the unit stands: a ready spell first (heal a hurt ally, else hurt a foe), then a basic attack. */
function bestAction(s: BattleState, u: Unit, rng: Rng): { state: BattleState; event: AiEvent } | null {
  for (const id of u.spells ?? []) {
    const def = spell(id);
    const targets = s.units
      .filter((t) => alive(t) && castProblem(s, u.id, id, t.id) === null)
      .filter((t) => (def.kind === 'heal' ? t.hp <= t.maxHp / 2 : def.kind === 'ward' ? t.id === u.id && u.hp < u.maxHp : true))
      .sort((a, b) => a.hp - b.hp);
    if (targets[0]) {
      const { state, outcome } = cast(s, rng, u.id, id, targets[0].id);
      return { state, event: { type: 'cast', outcome } };
    }
  }
  const foe = s.units.filter((v) => canAttack(s, u.id, v.id)).sort((a, b) => a.hp - b.hp)[0];
  if (foe) {
    const { state, outcome } = attack(s, rng, u.id, foe.id);
    return { state, event: { type: 'attack', outcome } };
  }
  return null;
}

/** Longest reach this unit has right now (basic attack or any ready offensive spell). */
function reach(u: Unit): number {
  const spells = (u.spells ?? [])
    .filter((id) => !((u.cooldowns[id] ?? 0) > 0) && spell(id).target === 'enemy')
    .map((id) => spell(id).range + (u.mods?.range ?? 0));
  return Math.max(u.statuses.disarmed ? 0 : u.range, ...spells, 1);
}

/**
 * Simple enemy: act from where it stands if it can; otherwise walk to the
 * reachable tile that gets it in reach of the nearest foe (or as close as
 * possible), then act if it can.
 */
export function enemyTurn(s: BattleState, rng: Rng): { state: BattleState; events: AiEvent[] } {
  const events: AiEvent[] = [];
  const u = currentUnit(s);
  const target = nearestFoe(s, u);
  if (!target) return { state: s, events };

  const now = bestAction(s, u, rng);
  if (now) return { state: now.state, events: [now.event] };

  const r = reach(u);
  const here = manhattan(u.x, u.y, target.x, target.y);
  const best = reachableTiles(s, u.id)
    .map(([x, y]) => ({ x, y, d: manhattan(x, y, target.x, target.y) }))
    .filter((t) => t.d < here)
    // Prefer the farthest tile that is still in reach, then the closest one.
    .sort((a, b) => Number(b.d <= r) - Number(a.d <= r) || (a.d <= r ? b.d - a.d : a.d - b.d) || a.y - b.y || a.x - b.x)[0];

  let state = s;
  if (best) {
    state = moveUnit(state, u.id, best.x, best.y);
    events.push({ type: 'move', unitId: u.id, x: best.x, y: best.y });
    const after = bestAction(state, currentUnit(state), rng);
    if (after) return { state: after.state, events: [...events, after.event] };
  } else {
    events.push({ type: 'wait', unitId: u.id });
  }
  return { state: endTurn(state), events };
}
