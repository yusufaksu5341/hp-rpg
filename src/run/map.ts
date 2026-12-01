import type { Rng } from '../core/rng';
import type { MapNode, NodeKind, RunMap } from '../core/state';

export const MAP_ROWS = 12;
export const MAP_COLS = 7;
const PATHS = 6;

const WEIGHTS: { kind: NodeKind; weight: number; minRow: number }[] = [
  { kind: 'battle', weight: 38, minRow: 0 },
  { kind: 'event', weight: 32, minRow: 1 },
  { kind: 'elite', weight: 9, minRow: 4 },
  { kind: 'rest', weight: 9, minRow: 5 },
  { kind: 'shop', weight: 8, minRow: 2 },
];

/** Act two is wartime: more elite fights and Death Eater patrols, fewer safe places to rest. */
const WEIGHTS_LATE: { kind: NodeKind; weight: number; minRow: number }[] = [
  { kind: 'battle', weight: 40, minRow: 0 },
  { kind: 'event', weight: 28, minRow: 1 },
  { kind: 'elite', weight: 18, minRow: 2 },
  { kind: 'rest', weight: 6, minRow: 5 },
  { kind: 'shop', weight: 8, minRow: 2 },
];

/** Kinds that should not appear twice in a row along a path. */
const NO_REPEAT: NodeKind[] = ['elite', 'rest', 'shop'];

function pickKind(rng: Rng, row: number, act = 1): NodeKind {
  const options = (act >= 2 ? WEIGHTS_LATE : WEIGHTS).filter((w) => row >= w.minRow);
  let roll = rng.int(1, options.reduce((s, w) => s + w.weight, 0));
  for (const o of options) {
    roll -= o.weight;
    if (roll <= 0) return o.kind;
  }
  return 'battle';
}

/**
 * Slay-the-Spire-style map: several random walks from the bottom row upward,
 * merged into one graph. Row 0 is always battles, the row before the boss is
 * always rest, the middle row is treasure, and the last row is a single boss.
 */
export function generateMap(rng: Rng, rows = MAP_ROWS, cols = MAP_COLS, act = 1): RunMap {
  const key = (r: number, c: number) => `${r},${c}`;
  const nodes = new Map<string, MapNode>();
  const bossRow = rows - 1;
  const bossCol = Math.floor(cols / 2);
  const ensure = (row: number, col: number) => {
    let n = nodes.get(key(row, col));
    if (!n) {
      n = { row, col, kind: 'battle', next: [] };
      nodes.set(key(row, col), n);
    }
    return n;
  };

  const starts = new Set<number>();
  for (let p = 0; p < PATHS; p++) {
    let col = rng.int(0, cols - 1);
    // Guarantee at least two different starting points.
    if (p === 1) while (starts.has(col) && starts.size === 1) col = rng.int(0, cols - 1);
    starts.add(col);
    for (let row = 0; row < bossRow - 1; row++) {
      const node = ensure(row, col);
      const nextCol = Math.min(cols - 1, Math.max(0, col + rng.int(-1, 1)));
      if (!node.next.includes(nextCol)) node.next.push(nextCol);
      col = nextCol;
    }
    const last = ensure(bossRow - 1, col);
    if (!last.next.includes(bossCol)) last.next.push(bossCol);
  }
  ensure(bossRow, bossCol).kind = 'boss';

  const middle = Math.floor(bossRow / 2);
  for (const n of nodes.values()) {
    n.next.sort((a, b) => a - b);
    if (n.kind === 'boss') continue;
    if (n.row === 0) n.kind = 'battle';
    else if (n.row === bossRow - 1) n.kind = 'rest';
    else if (n.row === middle) n.kind = 'treasure';
    else n.kind = pickKind(rng, n.row, act);
  }
  // Break up back-to-back elites, rests and shops.
  for (const n of [...nodes.values()].sort((a, b) => a.row - b.row)) {
    for (const c of n.next) {
      const child = nodes.get(key(n.row + 1, c))!;
      if (child.kind === n.kind && NO_REPEAT.includes(child.kind) && child.row !== bossRow - 1) child.kind = 'event';
    }
  }
  return {
    rows,
    cols,
    nodes: [...nodes.values()].sort((a, b) => a.row - b.row || a.col - b.col),
  };
}

export function nodeAt(map: RunMap, row: number, col: number): MapNode | undefined {
  return map.nodes.find((n) => n.row === row && n.col === col);
}

/** Nodes the player may step onto next. */
export function nextNodes(map: RunMap, position: { row: number; col: number } | null): MapNode[] {
  if (!position) return map.nodes.filter((n) => n.row === 0);
  const here = nodeAt(map, position.row, position.col);
  if (!here) return [];
  return here.next.map((c) => nodeAt(map, position.row + 1, c)!).filter(Boolean);
}
