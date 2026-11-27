import Phaser from 'phaser';
import { fonts, palette } from '../ui/theme';

export const ART = ['title', 'map', 'battle', 'event', 'rest', 'boss', 'parchment'] as const;
export const ICONS = [
  'node-battle', 'node-elite', 'node-boss', 'node-event', 'node-rest', 'node-treasure', 'node-shop',
  'spell-stun', 'spell-fire', 'spell-ice', 'spell-swirl', 'spell-unlock', 'spell-feather', 'spell-ghost', 'spell-blast',
  'spell-heal', 'spell-shield', 'spell-break', 'spell-push', 'spell-light', 'spell-spark', 'spell-sparkles', 'spell-water',
  'spell-potion', 'spell-staff', 'spell-skull', 'spell-snake', 'spell-vine', 'boon', 'hp',
  'foe-spider', 'foe-wolf', 'foe-zombie', 'foe-hood', 'foe-mask', 'map-steps', 'prophet', 'owl',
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
    for (const i of ICONS) this.load.svg(`icon-${i}`, `assets/icons/${i}.svg`, { width: 128, height: 128 });
  }

  create(): void {
    this.scene.start('Title', {});
  }
}
