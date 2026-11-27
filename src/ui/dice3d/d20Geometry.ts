import { BufferAttribute, BufferGeometry, IcosahedronGeometry, Matrix4, Quaternion, Vector3 } from 'three';

export interface D20Face {
  value: number;
  /** Triangle index in the non-indexed icosahedron geometry. */
  index: number;
  /** Outward unit normal in object space. */
  normal: Vector3;
  /** Unit vector from the face centre toward its first vertex (the "top" of the number). */
  up: Vector3;
}

export const ATLAS_COLS = 5;
export const ATLAS_ROWS = 4;

/**
 * Number the 20 icosahedron faces so opposite faces sum to 21.
 * Pairs are assigned in triangle order, which is stable across runs.
 */
export function buildD20Faces(radius = 1): D20Face[] {
  const pos = new IcosahedronGeometry(radius, 0).getAttribute('position');
  const raw = Array.from({ length: 20 }, (_, index) => {
    const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(pos, index * 3 + k)) as [
      Vector3,
      Vector3,
      Vector3,
    ];
    const centre = a.clone().add(b).add(c).divideScalar(3);
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (normal.dot(centre) < 0) normal.negate();
    const up = a.clone().sub(centre).normalize();
    return { index, normal, up, value: 0 };
  });

  let next = 1;
  for (const face of raw) {
    if (face.value) continue;
    const opposite = raw.find((g) => !g.value && g !== face && g.normal.dot(face.normal) < -0.999);
    if (!opposite) throw new Error('icosahedron has no opposite face');
    face.value = next;
    opposite.value = 21 - next;
    next++;
  }
  return raw;
}

/** Quaternion that shows `value` facing +Z (the camera) with its number upright. */
export function orientationFor(faces: D20Face[], value: number): Quaternion {
  const face = faces.find((f) => f.value === value);
  if (!face) throw new RangeError(`No d20 face with value ${value}`);
  const right = face.up.clone().cross(face.normal);
  // Rows of the rotation are the face basis: maps (right, up, normal) to (X, Y, Z).
  const m = new Matrix4().set(
    right.x, right.y, right.z, 0,
    face.up.x, face.up.y, face.up.z, 0,
    face.normal.x, face.normal.y, face.normal.z, 0,
    0, 0, 0, 1,
  );
  return new Quaternion().setFromRotationMatrix(m);
}

/** Icosahedron geometry with per-face UVs pointing into a 5x4 number atlas cell. */
export function buildD20Geometry(faces: D20Face[], radius = 1): BufferGeometry {
  const geometry = new IcosahedronGeometry(radius, 0);
  const uv = new Float32Array(20 * 3 * 2);
  // Equilateral triangle inside a unit cell, apex (vertex 0) on top.
  const tri: [number, number][] = [
    [0.5, 0.95],
    [0.05, 0.17],
    [0.95, 0.17],
  ];
  const pos = geometry.getAttribute('position');
  for (const face of faces) {
    const cell = face.value - 1;
    const col = cell % ATLAS_COLS;
    const row = Math.floor(cell / ATLAS_COLS);
    // Vertex 1/2 order decides mirroring; keep the texture readable from outside.
    const a = new Vector3().fromBufferAttribute(pos, face.index * 3);
    const b = new Vector3().fromBufferAttribute(pos, face.index * 3 + 1);
    const c = new Vector3().fromBufferAttribute(pos, face.index * 3 + 2);
    const flipped = b.clone().sub(a).cross(c.clone().sub(a)).dot(face.normal) < 0;
    const order = flipped ? [0, 2, 1] : [0, 1, 2];
    for (let k = 0; k < 3; k++) {
      const [u, v] = tri[order[k]!]!;
      uv[(face.index * 3 + k) * 2] = (col + u) / ATLAS_COLS;
      uv[(face.index * 3 + k) * 2 + 1] = 1 - (row + 1 - v) / ATLAS_ROWS;
    }
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  return geometry;
}
