import { item } from '../content/items';
import type { Rng } from '../core/rng';
import { currentUnit } from './battle';
import { alive, applyEffect, byId, manhattan, mapUnit } from './effects';
import type { BattleState, Hit } from './types';


export interface ItemOutcome {
  userId: string;
  itemId: string;
  hits: Hit[];
  willpower: number;
}

/** Why the active unit cannot use this item now, or null if it can. */
export function itemProblem(s: BattleState, userId: string, itemId: string): string | null {
  const u = byId(s, userId);
  if (!u || !alive(u)) return 'user is down';
  if (u.side !== 'player' || u.lifetime !== undefined) return 'only the party carries items';
  if ((s.items[itemId] ?? 0) <= 0) return `no ${itemId} left`;
  if (u.bonusUsed) return 'no bonus action left';
  return null;
}

/**
 * Use one of the party's items as a bonus action: on the user, or on every
 * enemy near the user for things like Darkness Powder.
 */
export function useItem(s: BattleState, rng: Rng, userId: string, itemId: string): { state: BattleState; outcome: ItemOutcome } {
  if (currentUnit(s).id !== userId) throw new Error(`It is not ${userId}'s turn`);
  const problem = itemProblem(s, userId, itemId);
  if (problem) throw new Error(problem);
  const def = item(itemId);
  let state: BattleState = { ...s, items: { ...s.items, [itemId]: (s.items[itemId] ?? 0) - 1 } };
  state = mapUnit(state, userId, (u) => ({ ...u, bonusUsed: true }));
  const user = byId(state, userId)!;
  const targets = def.enemiesWithin
    ? state.units.filter((v) => alive(v) && v.side !== user.side && manhattan(v.x, v.y, user.x, user.y) <= def.enemiesWithin!)
    : [user];
  const outcome: ItemOutcome = { userId, itemId, hits: [], willpower: 0 };
  for (const t of targets) {
    const hit: Hit = { unitId: t.id, damage: 0, healed: 0, shield: 0, statuses: [], bonuses: [], downed: false };
    if (def.heal) {
      hit.healed = Math.min(def.heal, t.maxHp - t.hp);
      state = mapUnit(state, t.id, (u) => ({ ...u, hp: u.hp + hit.healed }));
    }
    for (const e of def.effects ?? []) state = applyEffect({ state, caster: user, rng, hit, spellId: '' }, e);
    outcome.hits.push(hit);
  }
  if (def.willpower) {
    outcome.willpower = def.willpower;
    state = mapUnit(state, userId, (u) => ({ ...u, wp: u.wp + def.willpower! }));
  }
  return { state, outcome };
}
