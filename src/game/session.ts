import type Phaser from 'phaser';
import { SaveSystem } from '../core/save';
import type { GameState, House, Look, RaceId } from '../core/state';
import { browserStorage } from '../platform/storage';
import { randomSeed } from '../platform/seed';
import { startOrigin } from '../run/flow';
import { startRun } from '../run/run';

const { storage, persistent } = browserStorage();

/** Shared save system and the run currently being played. */
export const saves = new SaveSystem(storage, {
  migrations: {
    // v3 -> v4: two acts, a boss per act, experience and a bag of items.
    3: (old) => ({ ...(old as object), version: 4, act: 1, boss: 'bellatrix', xp: 0, items: { wiggenweld: 1 } }),
    // v4 -> v5: honour.
    4: (old) => ({ ...(old as object), version: 5, honour: 10 }),
  },
});
export const savesArePersistent = persistent;

let current: GameState | null = null;

export function startNewRun(name: string, race: RaceId, look: Look, house?: House): GameState {
  current = startOrigin(startRun({ name, race, look, house, seed: randomSeed(), now: Date.now() }));
  saves.save('auto', current);
  return current;
}

/** Load the autosaved run if it is still going. */
export function continueGame(): GameState | null {
  const loaded = saves.load('auto');
  current = loaded.ok && loaded.state.status === 'active' ? loaded.state : null;
  return current;
}

export function hasActiveRun(): boolean {
  const loaded = saves.load('auto');
  return loaded.ok && loaded.state.status === 'active';
}

export function getState(): GameState {
  if (!current) throw new Error('No run in progress');
  return current;
}

export function setState(next: GameState): void {
  current = next;
  saves.save('auto', next);
}

/** Which scene shows this state. */
export function sceneFor(state: GameState): string {
  if (state.status !== 'active') return 'RunEnd';
  switch (state.pending?.type) {
    case 'event':
      return 'Event';
    case 'battle':
      return 'Battle';
    case 'reward':
    case 'rest':
    case 'shop':
    case 'treasure':
    case 'levelup':
      return 'Step';
    default:
      return 'Map';
  }
}

/**
 * Start a scene with fresh data. Phaser keeps a scene's previous start data
 * when none is given, which once made a map battle reuse an event battle's
 * encounter, so every switch goes through here with explicit data.
 */
export function go(scene: Phaser.Scene, key: string, data: object = {}): void {
  scene.scene.start(key, data);
}

/** Save `next` and switch to the scene that should show it. */
export function advance(scene: Phaser.Scene, next: GameState): void {
  setState(next);
  go(scene, sceneFor(next));
}
