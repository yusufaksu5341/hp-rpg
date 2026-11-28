import Phaser from 'phaser';
import { fonts, hex, palette } from '../theme';

/** One shared hover tooltip per scene. */
export class Tooltip {
  private box: Phaser.GameObjects.Container;
  private bg: Phaser.GameObjects.Graphics;
  private title: Phaser.GameObjects.Text;
  private body: Phaser.GameObjects.Text;

  constructor(private scene: Phaser.Scene) {
    this.bg = scene.add.graphics();
    this.title = scene.add.text(12, 10, '', { fontFamily: fonts.body, fontSize: '19px', color: palette.gold, fontStyle: '600' });
    this.body = scene.add.text(12, 38, '', { fontFamily: fonts.body, fontSize: '17px', color: palette.bone, lineSpacing: 3, wordWrap: { width: 300 } });
    this.box = scene.add.container(0, 0, [this.bg, this.title, this.body]).setDepth(100).setVisible(false);
  }

  /** Show `content` next to `target` while the pointer is over it. */
  attach(target: Phaser.GameObjects.GameObject, content: () => { title: string; lines: string[] }): void {
    target
      .setInteractive({ useHandCursor: true })
      .on('pointerover', (p: Phaser.Input.Pointer) => this.show(content(), p.x, p.y))
      // Re-read the content as the pointer moves so numbers (health, cooldowns) stay current.
      .on('pointermove', (p: Phaser.Input.Pointer) => this.show(content(), p.x, p.y))
      .on('pointerout', () => this.hide());
  }

  hide(): void {
    this.box.setVisible(false);
  }

  show(c: { title: string; lines: string[] }, x: number, y: number): void {
    this.title.setText(c.title);
    this.body.setText(c.lines.join('\n'));
    const w = Math.max(this.title.width, this.body.width) + 24;
    const h = 38 + this.body.height + 12;
    this.bg.clear().fillStyle(hex(palette.ink), 0.96).fillRect(0, 0, w, h);
    this.bg.lineStyle(2, hex(palette.gold), 0.9).strokeRect(0, 0, w, h);
    this.box.setSize(w, h).setVisible(true);
    this.place(x, y);
  }

  private place(x: number, y: number): void {
    const { width, height } = this.scene.scale;
    const w = this.box.width;
    const h = this.box.height;
    this.box.setPosition(Math.min(width - w - 8, x + 16), Math.min(height - h - 8, Math.max(8, y + 16)));
  }
}
