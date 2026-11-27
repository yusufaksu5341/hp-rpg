import rawEvents from '../../content/events.json';
import type { Rng } from '../core/rng';
import type { GameState, RaceId } from '../core/state';

export interface EventDef {
  /** Ink knot name in content/story/<locale>/events.ink. */
  id: string;
  minRow: number;
  weight: number;
  /** Restrict to these races; omitted means everyone. */
  races?: RaceId[];
}

export const EVENTS: EventDef[] = rawEvents as EventDef[];

const seenFlag = (id: string) => `seen:${id}`;

/** Weighted pick of an event this run has not seen yet and that fits the row and race. */
export function chooseEvent(state: GameState, rng: Rng, row: number): EventDef | null {
  const options = EVENTS.filter(
    (e) =>
      row >= e.minRow &&
      !state.flags[seenFlag(e.id)] &&
      (!e.races || e.races.includes(state.player.race)),
  );
  if (options.length === 0) return null;
  let roll = rng.int(1, options.reduce((s, e) => s + e.weight, 0));
  return options.find((e) => (roll -= e.weight) <= 0) ?? options[0]!;
}

export function markSeen(state: GameState, id: string): GameState {
  return { ...state, flags: { ...state.flags, [seenFlag(id)]: true } };
}
