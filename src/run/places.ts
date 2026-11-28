import places from '../../content/places.json';
import type { MapNode } from '../core/state';

const PLACES = places as Record<MapNode['kind'], string[]>;

/** A stable place name for a road choice, so the same fork shows the same names after a reload. */
export function placeName(node: MapNode, seed: number): string {
  const list = PLACES[node.kind];
  const h = Math.abs(Math.imul(node.row * 31 + node.col * 7 + 1, 2654435761) ^ seed) >>> 0;
  return list[h % list.length]!;
}

/** Names for every signpost at one fork, never the same name twice. */
export function forkNames(nodes: MapNode[], seed: number): string[] {
  const used = new Set<string>();
  return nodes.map((node) => {
    const list = PLACES[node.kind];
    const start = list.indexOf(placeName(node, seed));
    for (let i = 0; i < list.length; i++) {
      const name = list[(start + i) % list.length]!;
      if (!used.has(name)) {
        used.add(name);
        return name;
      }
    }
    return list[start]!;
  });
}
