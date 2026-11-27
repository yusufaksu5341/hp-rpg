import Phaser from 'phaser';
import { hex, palette } from '../theme';

/** Dark slate panel with a thin gold frame and diamond corners. */
export function drawPanel(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { alpha?: number; border?: string } = {},
): void {
  const border = hex(opts.border ?? palette.gold);
  g.fillStyle(hex(palette.night), opts.alpha ?? 0.92);
  g.fillRoundedRect(x, y, w, h, 6);
  g.lineStyle(2, border, 0.9);
  g.strokeRoundedRect(x, y, w, h, 6);
  g.lineStyle(1, border, 0.35);
  g.strokeRoundedRect(x + 6, y + 6, w - 12, h - 12, 4);
  g.fillStyle(border, 1);
  for (const [cx, cy] of [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ] as const) {
    g.fillTriangle(cx - 6, cy, cx, cy - 6, cx + 6, cy);
    g.fillTriangle(cx - 6, cy, cx, cy + 6, cx + 6, cy);
  }
}

export class Panel extends Phaser.GameObjects.Container {
  readonly bg: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number, alpha?: number) {
    super(scene, x, y);
    this.bg = scene.add.graphics();
    drawPanel(this.bg, 0, 0, w, h, { alpha });
    this.add(this.bg);
    this.setSize(w, h);
    scene.add.existing(this);
  }
}
