import { createNewGame, type GameState, type RunMap } from '../src/core/state';

export const TEST_MAP: RunMap = { rows: 1, cols: 1, nodes: [{ row: 0, col: 0, kind: 'battle', next: [] }] };

/** createNewGame with a one-node map, for tests that do not care about the map. */
export function newGame(opts: Omit<Parameters<typeof createNewGame>[0], 'map'>): GameState {
  return createNewGame({ ...opts, map: TEST_MAP });
}
