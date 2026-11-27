import { companion } from '../content/companions';
import type { GameState } from '../core/state';

export const MAX_COMPANIONS = 2;
/** Battle unit id for a companion. */
export const companionUnitId = (id: string) => `companion:${id}`;

export function canRecruit(state: GameState, id: string): boolean {
  companion(id);
  return state.party.length < MAX_COMPANIONS && !state.party.some((c) => c.id === id);
}

/** Add a companion at full health. Returns the state unchanged if the party is full or they already joined. */
export function recruit(state: GameState, id: string): GameState {
  if (!canRecruit(state, id)) return state;
  const def = companion(id);
  return { ...state, party: [...state.party, { id, hp: def.maxHp, maxHp: def.maxHp }] };
}

/**
 * Carry HP out of a battle for the player and each companion. Companions at 0
 * HP have fallen and leave the run for good.
 */
export function applyBattleHp(state: GameState, hp: Record<string, number>): { state: GameState; fallen: string[] } {
  const fallen: string[] = [];
  const party = state.party.flatMap((c) => {
    const left = hp[companionUnitId(c.id)] ?? c.hp;
    if (left <= 0) {
      fallen.push(c.id);
      return [];
    }
    return [{ ...c, hp: Math.min(c.maxHp, left) }];
  });
  return { state: { ...state, party }, fallen };
}

/** Rest heals every companion by the same 30% as the player. */
export function healParty(state: GameState, fraction: number): GameState {
  return { ...state, party: state.party.map((c) => ({ ...c, hp: Math.min(c.maxHp, c.hp + Math.ceil(c.maxHp * fraction)) })) };
}
