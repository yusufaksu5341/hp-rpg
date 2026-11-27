import Phaser from 'phaser';
import { fonts, palette } from '../ui/theme';

export const ART = ['title', 'map', 'battle', 'event', 'rest', 'boss', 'parchment'] as const;
export const ICONS = [
  'node-battle', 'node-elite', 'node-boss', 'node-event', 'node-rest', 'node-treasure', 'node-shop',
  'spell-stun', 'spell-fire', 'spell-ice', 'spell-swirl', 'spell-unlock', 'spell-feather', 'spell-ghost', 'spell-blast',
  'spell-heal', 'spell-shield', 'spell-break', 'spell-push', 'spell-light', 'spell-spark', 'spell-sparkles', 'spell-water',
  'spell-potion', 'spell-staff', 'spell-skull', 'spell-snake', 'spell-vine', 'spell-bat', 'spell-firework', 'boon', 'hp',
  'foe-spider', 'foe-wolf', 'foe-zombie', 'foe-hood', 'foe-mask', 'map-steps', 'prophet', 'owl', 'obs-stones', 'obs-tree', 'obs-deadwood', 'obs-tomb',
] as const;

/** Loads every painting and icon once, with a progress bar. */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  preload(): void {
    const { width, height } = this.scale;
    const bar = this.add.rectangle(width / 2 - 200, height / 2, 0, 6, Phaser.Display.Color.HexStringToColor(palette.gold).color).setOrigin(0, 0.5);
    this.add.text(width / 2, height / 2 - 30, '…', { fontFamily: fonts.body, fontSize: '20px', color: palette.muted }).setOrigin(0.5);
    this.load.on(Phaser.Loader.Events.PROGRESS, (p: number) => (bar.width = 400 * p));
    for (const a of ART) this.load.image(`art-${a}`, `assets/art/${a}.jpg`);
    for (const i of ICONS) this.load.svg(`icon-${i}`, `assets/icons/${i}.svg`, { width: 24, height: 24 });
  }

  create(): void {
    for (const a of ART) pixelate(this, `art-${a}`);
    this.scene.start('Title', {});
  }
}

/** Levels per colour channel after pixelation: a limited palette like old games. */
const LEVELS = 10;
/** Paintings are redrawn this wide, then scaled up with hard edges. */
const PIXEL_WIDTH = 320;

/**
 * Turn a loaded painting into pixel art: shrink it, cut the colours down to a
 * small palette, and replace the texture. With pixelArt on, Phaser then
 * scales it up with crisp square pixels.
 */
function pixelate(scene: Phaser.Scene, key: string): void {
  const img = scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const w = PIXEL_WIDTH;
  const h = Math.round((img.height / img.width) * w);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const step = 255 / (LEVELS - 1);
  for (let i = 0; i < data.data.length; i += 4) {
    for (let c = 0; c < 3; c++) data.data[i + c] = Math.round(Math.round(data.data[i + c]! / step) * step);
  }
  ctx.putImageData(data, 0, 0);
  scene.textures.remove(key);
  scene.textures.addCanvas(key, canvas);
}
