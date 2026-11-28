import { chooseBoss } from '../combat/encounters';
import { RACES } from '../content/races';
import { ACTS, abilityModifier, changeAbility, type AbilityId, type GameState } from '../core/state';
import { generateMap } from './map';
import { healParty } from './party';
import { withRng } from './run';

/** Total experience needed to reach each level (index = level). */
export const LEVEL_XP = [0, 0, 20, 50, 90, 140, 200, 270, 350];
export const MAX_LEVEL = LEVEL_XP.length - 1;

export const XP_FOR = { battle: 10, elite: 25, boss: 50, event: 8 } as const;

export function nextLevelXp(level: number): number | null {
  return level >= MAX_LEVEL ? null : LEVEL_XP[level + 1]!;
}

export function gainXp(state: GameState, amount: number): GameState {
  return { ...state, xp: (state.xp ?? 0) + Math.max(0, amount) };
}

/** True when the character has enough experience for the next level. */
export function canLevelUp(state: GameState): boolean {
  const need = nextLevelXp(state.player.level);
  return need !== null && (state.xp ?? 0) >= need;
}

/** If a level is due, ask for it; otherwise leave the state alone. */
export function offerLevelUp(state: GameState): GameState {
  if (state.status !== 'active' || !canLevelUp(state)) return state;
  return { ...state, pending: { type: 'levelup', level: state.player.level + 1 } };
}

/** Hit points a new level brings: 4 plus the Constitution modifier, at least 2. */
export function levelHp(state: GameState): number {
  return Math.max(2, 4 + abilityModifier(state.player.abilities.con));
}

/** Take the new level: more health (healed too) and +1 to the chosen ability. */
export function claimLevelUp(state: GameState, ability: AbilityId): GameState {
  if (state.pending?.type !== 'levelup') throw new Error('No level to take');
  const hp = levelHp(state);
  let s: GameState = { ...state, player: { ...state.player, level: state.player.level + 1 }, maxHp: state.maxHp + hp, hp: state.hp + hp };
  s = changeAbility(s, ability, 1);
  return offerLevelUp({ ...s, pending: undefined });
}

/**
 * Beating an act's boss: either the run is won, or the next act begins with a
 * new road, a new boss from that act's pool, and a short rest for everyone.
 */
export function finishAct(state: GameState): GameState {
  const act = state.act ?? 1;
  if (act >= ACTS) return { ...state, status: 'won' };
  const { state: s, value } = withRng(state, (rng) => ({ map: generateMap(rng, undefined, undefined, act + 1), boss: chooseBoss(rng, act + 1) }));
  const rested = healParty({ ...s, hp: Math.min(s.maxHp, s.hp + Math.ceil(s.maxHp * 0.3)) }, 0.3);
  return { ...rested, act: act + 1, boss: value.boss, map: value.map, position: null, visited: [], pending: undefined };
}

/** Starting ability scores for a race, for the creator and the inventory. */
export const startingAbilities = (race: GameState['player']['race']) => RACES[race].abilities;
