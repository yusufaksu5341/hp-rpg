/** Fresh seed for a new game. Lives outside src/core because it uses ambient randomness. */
export function randomSeed(): number {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0] ?? Date.now() >>> 0;
}
