import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { buildD20Faces, orientationFor } from '../../src/ui/dice3d/d20Geometry';

describe('d20 geometry', () => {
  const faces = buildD20Faces();

  it('has 20 faces numbered 1..20 exactly once', () => {
    expect(faces).toHaveLength(20);
    expect(faces.map((f) => f.value).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    );
  });

  it('opposite faces sum to 21, like a real d20', () => {
    for (const f of faces) {
      const opposite = faces.find((g) => g.normal.dot(f.normal) < -0.999);
      expect(opposite).toBeDefined();
      expect(f.value + opposite!.value).toBe(21);
    }
  });

  it.each(Array.from({ length: 20 }, (_, i) => i + 1))(
    'orientationFor(%i) turns that face toward the camera, upright',
    (value) => {
      const face = faces.find((f) => f.value === value)!;
      const q = orientationFor(faces, value);
      const normal = face.normal.clone().applyQuaternion(q);
      const up = face.up.clone().applyQuaternion(q);
      expect(normal.distanceTo(new Vector3(0, 0, 1))).toBeLessThan(1e-6);
      expect(up.distanceTo(new Vector3(0, 1, 0))).toBeLessThan(1e-6);
    },
  );

  it('rejects values outside 1..20', () => {
    expect(() => orientationFor(faces, 0)).toThrow(RangeError);
    expect(() => orientationFor(faces, 21)).toThrow(RangeError);
  });
});
