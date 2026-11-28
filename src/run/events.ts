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
  /** Flags that must be set earlier in the run (path-based events). */
  requires?: string[];
  /** Flags that must not be set. */
  excludes?: string[];
  /** Acts it fits in the timeline (both when omitted). */
  acts?: number[];
}

/** Flag the Daily Prophet sets when it tips you off about an event: it turns up much more often. */
export const hintFlag = (id: string) => `hint:${id}`;

export const EVENTS: EventDef[] = rawEvents as EventDef[];

const seenFlag = (id: string) => `seen:${id}`;

/** Weighted pick of an event this run has not seen yet and that fits the row and race. */
export function chooseEvent(state: GameState, rng: Rng, row: number): EventDef | null {
  const options = EVENTS.filter(
    (e) =>
      row >= e.minRow &&
      (!e.acts || e.acts.includes(state.act ?? 1)) &&
      !state.flags[seenFlag(e.id)] &&
      (!e.races || e.races.includes(state.player.race)) &&
      (e.requires ?? []).every((f) => !!state.flags[f]) &&
      !(e.excludes ?? []).some((f) => !!state.flags[f]),
  );
  if (options.length === 0) return null;
  const weight = (e: EventDef) => e.weight * (state.flags[hintFlag(e.id)] ? 4 : 1);
  let roll = rng.int(1, options.reduce((s, e) => s + weight(e), 0));
  return options.find((e) => (roll -= weight(e)) <= 0) ?? options[0]!;
}

export function markSeen(state: GameState, id: string): GameState {
  return { ...state, flags: { ...state.flags, [seenFlag(id)]: true } };
}
