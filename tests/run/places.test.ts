import { describe, expect, it } from 'vitest';
import places from '../../content/places.json';
import { placeName } from '../../src/run/places';

describe('road signposts', () => {
  it('has place names for every kind of stop', () => {
    for (const kind of ['battle', 'elite', 'event', 'rest', 'shop', 'treasure', 'boss']) {
      expect((places as Record<string, string[]>)[kind]?.length, kind).toBeGreaterThan(0);
    }
  });

  it('names a fork the same way every time for the same run', () => {
    const node = { row: 3, col: 2, kind: 'event' as const, next: [] };
    expect(placeName(node, 42)).toBe(placeName(node, 42));
    expect(places.event).toContain(placeName(node, 42));
  });
});
