import { companion } from '../content/companions';
import { SPELLS } from '../content/spells';
import { HONOUR_MAX, type GameState } from '../core/state';

/** Honour lost for learning an Unforgivable Curse. */
export const LEARN_COST = 3;
/** Honour lost each time the party casts one in battle. */
export const CAST_COST = 1;
/** A companion walks out once honour falls this far below what they need. */
export const LEAVE_GAP = 3;

export const isUnforgivable = (spellId: string) => !!SPELLS[spellId]?.unforgivable;

export function changeHonour(state: GameState, delta: number): GameState {
  const honour = Math.max(0, Math.min(HONOUR_MAX, (state.honour ?? HONOUR_MAX) + delta));
  return { ...state, honour };
}

/** Will this companion fight beside you at your current honour? */
export function honourAllows(state: GameState, id: string): boolean {
  return (state.honour ?? HONOUR_MAX) >= companion(id).minHonour;
}

/**
 * After a battle: pay for every Unforgivable the party cast, then anyone who
 * can no longer stomach it leaves.
 */
export function settleHonour(state: GameState, casts: number): { state: GameState; left: string[] } {
  const s = casts ? changeHonour(state, -casts * CAST_COST) : state;
  const left = s.party.filter((c) => s.honour < companion(c.id).minHonour - LEAVE_GAP + 1).map((c) => c.id);
  return { state: left.length ? { ...s, party: s.party.filter((c) => !left.includes(c.id)) } : s, left };
}
