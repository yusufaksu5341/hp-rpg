import places from '../../content/places.json';
import type { MapNode } from '../core/state';

const PLACES = places as Record<MapNode['kind'], string[]>;

/** A stable place name for a road choice, so the same fork shows the same names after a reload. */
export function placeName(node: MapNode, seed: number): string {
  const list = PLACES[node.kind];
  const h = Math.abs(Math.imul(node.row * 31 + node.col * 7 + 1, 2654435761) ^ seed) >>> 0;
  return list[h % list.length]!;
}
