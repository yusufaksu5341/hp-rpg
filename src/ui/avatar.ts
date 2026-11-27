import { createAvatar } from '@dicebear/core';
import * as adventurer from '@dicebear/adventurer';
import Phaser from 'phaser';
import type { Rng } from '../core/rng';
import type { Avatar } from '../core/state';

const variants = (prefix: string, n: number) =>
  Array.from({ length: n }, (_, i) => `${prefix}${String(i + 1).padStart(2, '0')}`);

/** Options offered in the character creator, per DiceBear "adventurer" (CC BY 4.0, Lisa Wischofsky). */
export const AVATAR_OPTIONS = {
  hair: [...variants('short', 19), ...variants('long', 26)],
  hairColor: ['0e0e0e', '562306', '6a4e35', 'ac6511', 'cb6820', 'ab2a18', 'e5d7a3', 'b9a05f', 'afafaf', '3eac2c', '85c2c6', 'dba3be'],
  eyes: variants('variant', 26),
  eyebrows: variants('variant', 15),
  mouth: variants('variant', 30),
  glasses: [null, ...variants('variant', 5)],
  earrings: [null, ...variants('variant', 6)],
  features: [null, 'freckles', 'blush', 'birthmark', 'mustache'],
} as const;

export type AvatarPart = keyof typeof AVATAR_OPTIONS | 'skinColor';

export function avatarDataUri(a: Avatar): string {
  const svg = createAvatar(adventurer, {
    seed: a.seed,
    skinColor: [a.skinColor],
    hair: [a.hair as never],
    hairColor: [a.hairColor],
    eyes: [a.eyes as never],
    eyebrows: [a.eyebrows as never],
    mouth: [a.mouth as never],
    glasses: a.glasses ? [a.glasses as never] : undefined,
    glassesProbability: a.glasses ? 100 : 0,
    earrings: a.earrings ? [a.earrings as never] : undefined,
    earringsProbability: a.earrings ? 100 : 0,
    features: a.features ? [a.features as never] : undefined,
    featuresProbability: a.features ? 100 : 0,
  }).toString();
  // Phaser's loader decodes data URIs with atob, so it needs base64, not DiceBear's utf8 form.
  const bytes = new TextEncoder().encode(svg);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

/** A seeded random look; used for new characters and for generated NPC faces. */
export function randomAvatar(rng: Rng, skinTones: readonly string[], seed: string): Avatar {
  const pick = <T,>(list: readonly T[]) => list[rng.int(0, list.length - 1)]!;
  return {
    seed,
    skinColor: pick(skinTones),
    hair: pick(AVATAR_OPTIONS.hair),
    hairColor: pick(AVATAR_OPTIONS.hairColor),
    eyes: pick(AVATAR_OPTIONS.eyes),
    eyebrows: pick(AVATAR_OPTIONS.eyebrows),
    mouth: pick(AVATAR_OPTIONS.mouth),
    glasses: rng.int(1, 5) === 1 ? pick(AVATAR_OPTIONS.glasses.slice(1)) : null,
    earrings: rng.int(1, 4) === 1 ? pick(AVATAR_OPTIONS.earrings.slice(1)) : null,
    features: rng.int(1, 3) === 1 ? pick(AVATAR_OPTIONS.features.slice(1)) : null,
  };
}

const SKIN_FOR_NPC = ['f2d3b1', 'ecad80', '9e5622', '763900', 'fdd5b1'];

export function npcAvatar(seed: string): Avatar {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  // Local tiny Rng-like generator so NPC faces never touch the run's dice.
  let state = h >>> 0;
  const rng = {
    int(min: number, max: number) {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return min + Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min + 1));
    },
  } as unknown as Rng;
  return randomAvatar(rng, SKIN_FOR_NPC, seed);
}

/** Loads in flight, shared so two callers never queue the same texture key twice. */
const inFlight = new Map<string, Promise<string>>();

/** Load (or reuse) a Phaser texture for this avatar; resolves with the texture key. */
export function avatarTexture(scene: Phaser.Scene, a: Avatar, size = 256): Promise<string> {
  const uri = avatarDataUri(a);
  let hash = 0;
  for (let i = 0; i < uri.length; i++) hash = (Math.imul(31, hash) + uri.charCodeAt(i)) | 0;
  const key = `avatar-${(hash >>> 0).toString(36)}-${size}`;
  if (scene.textures.exists(key)) return Promise.resolve(key);
  const pending = inFlight.get(key);
  if (pending) return pending;
  const load = new Promise<string>((resolve, reject) => {
    scene.load.svg(key, uri, { width: size, height: size });
    scene.load.once(`filecomplete-svg-${key}`, () => resolve(key));
    scene.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      if (file.key === key) reject(new Error(`avatar ${key} failed to load`));
    });
    scene.load.start();
  }).finally(() => inFlight.delete(key));
  inFlight.set(key, load);
  return load;
}
