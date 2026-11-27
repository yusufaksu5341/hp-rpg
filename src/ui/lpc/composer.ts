import Phaser from 'phaser';
import files from '../../../content/lpc/files.json';
import manifest from '../../../content/lpc/manifest.json';
import palettes from '../../../content/lpc/palettes.json';
import type { Look } from './look';

type Anim = 'walk' | 'slash' | 'hurt';
interface Part {
  layers: { z: number; dirs: Partial<Record<'male' | 'female', string>> }[];
  recolor: { material: 'body' | 'hair' | 'cloth'; base: string } | null;
  variants: string[];
}
interface Layer {
  path: string;
  z: number;
  recolor?: { material: 'body' | 'hair' | 'cloth'; base: string; target: string };
}

const PARTS = manifest as unknown as Record<string, Part>;
const PALETTES = palettes as Record<string, Record<string, string[]>>;
const FILES = new Set(files as string[]);
const ROOT = 'assets/lpc/';

export const FRAME = 64;
/** LPC sheet rows: which way the character faces. */
export const DIR = { up: 0, left: 1, down: 2, right: 3 } as const;
export type Facing = keyof typeof DIR;
export const COLUMNS: Record<Anim, number> = { walk: 9, slash: 6, hurt: 6 };

/** Every layer needed to draw `look` for one animation, bottom to top. */
export function layersFor(look: Look, anim: Anim): Layer[] {
  const sex: 'male' | 'female' = look.body === 'female' ? 'female' : 'male';
  const out: Layer[] = [];
  const add = (partId: string, color?: string) => {
    const part = PARTS[partId];
    if (!part) throw new Error(`Unknown LPC part ${partId}`);
    for (const layer of part.layers) {
      const dir = layer.dirs[sex] ?? layer.dirs.male ?? layer.dirs.female;
      if (!dir) continue;
      const variant = part.variants.length ? (color && part.variants.includes(color) ? color : part.variants[0]) : null;
      const path = variant ? `${dir}${anim}/${variant}.png` : `${dir}${anim}.png`;
      if (!FILES.has(path)) continue;
      const recolor = part.recolor && color && !variant ? { ...part.recolor, target: color } : undefined;
      out.push({ path, z: layer.z, recolor });
    }
  };
  add(`body.${look.body}`, look.body === 'male' || look.body === 'female' ? look.skin : undefined);
  add(`head.${look.head}`, look.skin);
  if (look.legs) add('legs', look.legs);
  if (look.feet) add('feet', look.feet);
  if (look.outfit) {
    const kind = look.outfit.kind === 'robe' && sex === 'male' ? 'frock' : look.outfit.kind === 'frock' && sex === 'female' ? 'robe' : look.outfit.kind;
    add(`outfit.${kind}`, look.outfit.color);
  }
  if (look.cape) add('cape', look.cape);
  if (look.scarf) add('scarf', look.scarf);
  if (look.beard) add(`beard.${look.beard.style}`, look.beard.color);
  if (look.hair && !(look.hat?.kind === 'hood')) add(`hair.${look.hair.style}`, look.hair.color);
  if (look.mask) add('mask', look.mask);
  if (look.glasses) add(`glasses.${look.glasses.kind}`, look.glasses.color);
  if (look.hat) add(`hat.${look.hat.kind}`, look.hat.color);
  return out.sort((a, b) => a.z - b.z);
}

const hexToRgb = (h: string) => {
  const n = Number.parseInt(h.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
};

/** Swap each colour of the base palette for the same-index colour of the target palette. */
function recolor(img: CanvasImageSource, w: number, h: number, r: NonNullable<Layer['recolor']>): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const from = PALETTES[r.material]?.[r.base];
  const to = PALETTES[r.material]?.[r.target];
  if (!from || !to || r.base === r.target) return canvas;
  const map = new Map<number, readonly [number, number, number]>();
  from.forEach((c, i) => {
    const [fr, fg, fb] = hexToRgb(c);
    map.set((fr << 16) | (fg << 8) | fb, hexToRgb(to[Math.min(i, to.length - 1)]!));
  });
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    const hit = map.get((px[i]! << 16) | (px[i + 1]! << 8) | px[i + 2]!);
    if (hit) [px[i], px[i + 1], px[i + 2]] = hit;
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}

function loadImages(scene: Phaser.Scene, paths: string[]): Promise<void> {
  const missing = paths.filter((p) => !scene.textures.exists(`lpc:${p}`));
  if (missing.length === 0) return Promise.resolve();
  return new Promise((resolve) => {
    for (const p of missing) scene.load.image(`lpc:${p}`, ROOT + p);
    scene.load.once(Phaser.Loader.Events.COMPLETE, () => resolve());
    scene.load.start();
  });
}

function keyFor(look: Look): string {
  const s = JSON.stringify(look);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return `char-${(h >>> 0).toString(36)}`;
}

const inFlight = new Map<string, Promise<string>>();

/**
 * Build (once) the walk, slash and hurt sheets for a look, plus Phaser
 * animations `<key>-idle-<facing>`, `<key>-cast-<facing>` and `<key>-hurt`.
 * Resolves with the base key.
 */
export function characterTextures(scene: Phaser.Scene, look: Look): Promise<string> {
  const key = keyFor(look);
  if (scene.textures.exists(`${key}-walk`)) return Promise.resolve(key);
  const pending = inFlight.get(key);
  if (pending) return pending;
  const anims: Anim[] = ['walk', 'slash', 'hurt'];
  const build = (async () => {
    const all = anims.flatMap((a) => layersFor(look, a));
    await loadImages(scene, [...new Set(all.map((l) => l.path))]);
    for (const anim of anims) {
      const layers = layersFor(look, anim);
      const w = COLUMNS[anim] * FRAME;
      const h = anim === 'hurt' ? FRAME : FRAME * 4;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      for (const layer of layers) {
        const img = scene.textures.get(`lpc:${layer.path}`).getSourceImage() as HTMLImageElement;
        ctx.drawImage(layer.recolor ? recolor(img, img.width, img.height, layer.recolor) : img, 0, 0);
      }
      if (!scene.textures.exists(`${key}-${anim}`)) {
        scene.textures.addSpriteSheet(`${key}-${anim}`, canvas as unknown as HTMLImageElement, { frameWidth: FRAME, frameHeight: FRAME });
        // Pixel art: scale up with hard edges instead of blurring.
        scene.textures.get(`${key}-${anim}`).setFilter(Phaser.Textures.FilterMode.NEAREST);
      }
    }
    const mk = (name: string, sheet: Anim, frames: number[], rate: number, repeat: number) => {
      if (!scene.anims.exists(`${key}-${name}`)) {
        scene.anims.create({ key: `${key}-${name}`, frames: scene.anims.generateFrameNumbers(`${key}-${sheet}`, { frames }), frameRate: rate, repeat });
      }
    };
    for (const [facing, row] of Object.entries(DIR)) {
      mk(`idle-${facing}`, 'walk', [row * 9], 1, 0);
      mk(`walk-${facing}`, 'walk', Array.from({ length: 8 }, (_, i) => row * 9 + 1 + i), 12, -1);
      mk(`cast-${facing}`, 'slash', Array.from({ length: 6 }, (_, i) => row * 6 + i), 14, 0);
    }
    mk('hurt', 'hurt', [0, 1, 2, 3, 4, 5], 12, 0);
    return key;
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, build);
  return build;
}

/** Add a sprite for `look`; it appears once its textures are built. */
export function addCharacter(
  scene: Phaser.Scene,
  x: number,
  y: number,
  look: Look,
  facing: Facing = 'down',
  scale = 2,
): Phaser.GameObjects.Sprite {
  const sprite = scene.add.sprite(x, y, '__DEFAULT').setVisible(false).setScale(scale);
  void characterTextures(scene, look).then((key) => {
    if (!sprite.active) return;
    sprite.setData('lpcKey', key).setTexture(`${key}-walk`, DIR[facing] * 9).setVisible(true);
  });
  return sprite;
}

/** Play the wand-flick animation, then return to standing. */
export function playCast(sprite: Phaser.GameObjects.Sprite, facing: Facing): Promise<void> {
  const key = sprite.getData('lpcKey') as string | undefined;
  if (!key) return Promise.resolve();
  return new Promise((resolve) => {
    sprite.play(`${key}-cast-${facing}`);
    sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      sprite.play(`${key}-idle-${facing}`);
      resolve();
    });
  });
}

/** Head-and-shoulders crop of a character, for portraits in the HUD. */
export function addPortrait(scene: Phaser.Scene, x: number, y: number, look: Look, size = 52): Phaser.GameObjects.Sprite {
  // In a 64px LPC frame the head sits roughly in x 16..48, y 6..38.
  const scale = size / 32;
  const sprite = scene.add.sprite(x, y, '__DEFAULT').setVisible(false).setScale(scale);
  void characterTextures(scene, look).then((key) => {
    if (!sprite.active) return;
    sprite.setTexture(`${key}-walk`, DIR.down * 9).setCrop(16, 6, 32, 32).setOrigin(0.5, 0.34).setVisible(true);
  });
  return sprite;
}
