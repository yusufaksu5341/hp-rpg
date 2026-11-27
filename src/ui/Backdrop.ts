import Phaser from 'phaser';
import { hex, palette } from './theme';

/** Painted-style backdrops drawn from layered silhouettes until real art lands. */
const SCENES: Record<string, { sky: [string, string]; hills: string[]; moon?: string; castle?: boolean }> = {
  title: { sky: ['#1b2233', '#4a3a3a'], hills: ['#2a2f3d', '#1d2230', '#121620'], moon: '#e8dcc0', castle: true },
  road: { sky: ['#2a3346', '#6b5a4a'], hills: ['#3a4150', '#2a2f3b', '#1a1d26'] },
  castle: { sky: ['#1b2233', '#3b3550'], hills: ['#262b3a', '#191d29', '#10131b'], moon: '#d9c9a3', castle: true },
  vault: { sky: ['#1a1410', '#3a2a1a'], hills: ['#2a1f16', '#1d160f', '#120d09'] },
  forest: { sky: ['#14201c', '#2f3a2c'], hills: ['#1d2a22', '#142019', '#0c1410'] },
  night: { sky: ['#0d0f18', '#1f2433'], hills: ['#171b26', '#10131b', '#090b10'], moon: '#c9d0e0' },
};

function ridge(g: Phaser.GameObjects.Graphics, w: number, baseY: number, amp: number, seed: number, color: string) {
  g.fillStyle(hex(color), 1);
  g.beginPath();
  g.moveTo(0, baseY);
  for (let x = 0; x <= w; x += 40) {
    const y = baseY - amp * (0.5 + 0.5 * Math.sin(x * 0.006 + seed) * Math.cos(x * 0.013 + seed * 2));
    g.lineTo(x, y);
  }
  g.lineTo(w, 720);
  g.lineTo(0, 720);
  g.closePath();
  g.fillPath();
}

export function drawBackdrop(scene: Phaser.Scene, id: string, existing?: Phaser.GameObjects.Graphics) {
  const def = SCENES[id] ?? SCENES.road!;
  const { width: w, height: h } = scene.scale;
  const g = existing?.clear() ?? scene.add.graphics().setDepth(-10);
  const top = Phaser.Display.Color.HexStringToColor(def.sky[0]);
  const bottom = Phaser.Display.Color.HexStringToColor(def.sky[1]);
  for (let i = 0; i < 24; i++) {
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(top, bottom, 23, i);
    g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
    g.fillRect(0, (h * i) / 24, w, h / 24 + 1);
  }
  if (def.moon) {
    g.fillStyle(hex(def.moon), 0.12);
    g.fillCircle(w * 0.86, h * 0.36, 90);
    g.fillStyle(hex(def.moon), 0.9);
    g.fillCircle(w * 0.86, h * 0.36, 42);
  }
  def.hills.forEach((color, i) => {
    if (def.castle && i === 1) {
      // Castle on the middle ridge: towers of varying height.
      g.fillStyle(hex(color), 1);
      const cx = w * 0.62;
      const baseY = h * 0.5;
      [[-90, 70], [-50, 120], [-10, 90], [30, 150], [70, 80], [110, 110]].forEach(([dx, th]) => {
        g.fillRect(cx + dx!, baseY - th!, 26, th! + 60);
        g.fillTriangle(cx + dx! - 4, baseY - th!, cx + dx! + 13, baseY - th! - 34, cx + dx! + 30, baseY - th!);
      });
      g.fillStyle(hex(palette.goldBright), 0.8);
      [[-42, 70], [38, 95], [117, 60], [-82, 40]].forEach(([dx, dy]) => g.fillRect(cx + dx!, baseY - dy!, 4, 7));
    }
    ridge(g, w, h * (0.55 + i * 0.13), 70 - i * 12, i * 1.7 + id.length, color);
  });
  return g;
}

/** Soft dark gradient behind UI text. */
export function vignette(scene: Phaser.Scene, depth = -5) {
  const { width: w, height: h } = scene.scale;
  const g = scene.add.graphics().setDepth(depth);
  for (let i = 0; i < 12; i++) {
    g.fillStyle(0x000000, 0.04);
    g.fillRect(0, h - (h * (i + 1)) / 12, w, (h * (i + 1)) / 12);
  }
  return g;
}
