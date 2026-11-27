import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { MAP_ROWS, generateMap, nextNodes, nodeAt } from '../../src/run/map';

describe('generateMap', () => {
  const seeds = Array.from({ length: 40 }, (_, i) => i + 1);

  it('is deterministic for a seed', () => {
    expect(generateMap(new Rng(5))).toEqual(generateMap(new Rng(5)));
  });

  it.each(seeds)('seed %i: every node can reach the boss and the structure rules hold', (seed) => {
    const map = generateMap(new Rng(seed));
    const boss = map.nodes.filter((n) => n.kind === 'boss');
    expect(boss).toHaveLength(1);
    expect(boss[0]!.row).toBe(MAP_ROWS - 1);
    expect(map.nodes.filter((n) => n.row === 0).length).toBeGreaterThanOrEqual(2);
    for (const n of map.nodes) {
      if (n.row === 0) expect(n.kind).toBe('battle');
      if (n.row === MAP_ROWS - 2) expect(n.kind).toBe('rest');
      if (n.row < 4) expect(n.kind).not.toBe('elite');
      if (n.row < 5 || n.row === MAP_ROWS - 2) expect(n.kind === 'rest').toBe(n.row === MAP_ROWS - 2);
      if (n.kind !== 'boss') {
        expect(n.next.length).toBeGreaterThan(0);
        for (const c of n.next) {
          const child = nodeAt(map, n.row + 1, c);
          expect(child).toBeDefined();
          expect(Math.abs(c - n.col)).toBeLessThanOrEqual(n.row === MAP_ROWS - 2 ? 7 : 1);
        }
      }
    }
  });

  it('nextNodes starts on row 0 and follows edges', () => {
    const map = generateMap(new Rng(9));
    const first = nextNodes(map, null);
    expect(first.every((n) => n.row === 0)).toBe(true);
    const step = nextNodes(map, { row: first[0]!.row, col: first[0]!.col });
    expect(step.every((n) => n.row === 1)).toBe(true);
    expect(step.length).toBeGreaterThan(0);
  });
});
