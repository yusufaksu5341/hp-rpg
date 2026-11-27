import { RACES } from '../content/races';
import { SaveSystem } from '../core/save';
import { createNewGame, type GameState, type RaceId } from '../core/state';
import { browserStorage } from '../platform/storage';
import { randomSeed } from '../platform/seed';

const { storage, persistent } = browserStorage();

/** Shared save system and the game currently being played. */
export const saves = new SaveSystem(storage);
export const savesArePersistent = persistent;

let current: GameState | null = null;

export function startNewGame(name: string, race: RaceId): GameState {
  const def = RACES[race];
  current = createNewGame({
    name,
    race,
    seed: randomSeed(),
    now: Date.now(),
    abilities: def.abilities,
    proficiencies: def.proficiencies,
    factions: def.factions,
  });
  saves.save('auto', current);
  return current;
}

export function continueGame(): GameState | null {
  const loaded = saves.load('auto');
  current = loaded.ok ? loaded.state : null;
  return current;
}

export function hasAutosave(): boolean {
  return saves.load('auto').ok;
}

export function getState(): GameState {
  if (!current) throw new Error('No game in progress');
  return current;
}

export function setState(next: GameState, autosave = true): void {
  current = next;
  if (autosave) saves.save('auto', next);
}
