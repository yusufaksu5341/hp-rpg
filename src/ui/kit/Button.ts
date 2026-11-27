import Phaser from 'phaser';
import { fonts, hex, palette } from '../theme';

export interface ButtonOptions {
  width?: number;
  height?: number;
  fontSize?: number;
  variant?: 'primary' | 'ghost';
  align?: 'center' | 'left';
}

/** Text button with hover, press and disabled states. */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Graphics;
  readonly label: Phaser.GameObjects.Text;
  private enabled = true;
  private hovered = false;
  private readonly boxW: number;
  private readonly boxH: number;
  private readonly variant: 'primary' | 'ghost';

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    text: string,
    onClick: () => void,
    opts: ButtonOptions = {},
  ) {
    super(scene, x, y);
    this.variant = opts.variant ?? 'primary';
    const fontSize = opts.fontSize ?? 22;
    this.label = scene.add.text(0, 0, text, {
      fontFamily: this.variant === 'primary' ? fonts.display : fonts.body,
      fontSize: `${fontSize}px`,
      color: palette.bone,
      wordWrap: opts.width ? { width: opts.width - 32 } : undefined,
    });
    this.boxW = opts.width ?? this.label.width + 48;
    this.boxH = Math.max(opts.height ?? fontSize + 24, this.label.height + 20);
    const left = opts.align === 'left';
    this.label.setOrigin(left ? 0 : 0.5, 0.5).setPosition(left ? -this.boxW / 2 + 18 : 0, 0);
    this.bg = scene.add.graphics();
    this.add([this.bg, this.label]);
    this.setSize(this.boxW, this.boxH);
    this.setInteractive({ useHandCursor: true })
      .on('pointerover', () => {
        this.hovered = true;
        this.redraw();
      })
      .on('pointerout', () => {
        this.hovered = false;
        this.redraw();
      })
      .on('pointerup', () => {
        if (this.enabled) onClick();
      });
    this.redraw();
    scene.add.existing(this);
  }

  get buttonHeight(): number {
    return this.boxH;
  }

  setEnabled(enabled: boolean): this {
    this.enabled = enabled;
    this.setAlpha(enabled ? 1 : 0.45);
    this.redraw();
    return this;
  }

  private redraw(): void {
    const g = this.bg.clear();
    const active = this.enabled && this.hovered;
    const x = -this.boxW / 2;
    const y = -this.boxH / 2;
    if (this.variant === 'primary') {
      g.fillStyle(hex(active ? palette.umber : palette.slate), 0.95);
      g.fillRoundedRect(x, y, this.boxW, this.boxH, 4);
      g.lineStyle(2, hex(palette.gold), active ? 1 : 0.7);
      g.strokeRoundedRect(x, y, this.boxW, this.boxH, 4);
    } else {
      g.fillStyle(hex(palette.slate), active ? 0.75 : 0.35);
      g.fillRoundedRect(x, y, this.boxW, this.boxH, 4);
      if (active) {
        g.fillStyle(hex(palette.gold), 1);
        g.fillRect(x, y + 6, 3, this.boxH - 12);
      }
    }
    this.label.setColor(active ? palette.goldBright : palette.bone);
  }
}
