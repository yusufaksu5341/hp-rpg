import Phaser from 'phaser';
import { getState, go, sceneFor, startNewRun } from '../game/session';
import { t } from '../i18n';
import { Button } from '../ui/kit/Button';
import { drawPanel } from '../ui/kit/Panel';
import { fonts, palette } from '../ui/theme';

/** Overlay menu: resume, restart the run with the same character, or go to the title. */
export class PauseScene extends Phaser.Scene {
  private under = '';

  constructor() {
    super('Pause');
  }

  create(data: { under: string }): void {
    this.under = data.under;
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x05040a, 0.7).setOrigin(0).setInteractive();
    const w = 380;
    const h = 390;
    const g = this.add.graphics();
    drawPanel(g, width / 2 - w / 2, height / 2 - h / 2, w, h);
    this.add.text(width / 2, height / 2 - h / 2 + 40, t('pause.title'), { fontFamily: fonts.display, fontSize: '32px', color: palette.bone }).setOrigin(0.5);
    const items: [string, () => void][] = [
      [t('pause.resume'), () => this.resume()],
      [t('inventory.open'), () => this.inventory()],
      [t('pause.restart'), () => this.restart()],
      [t('pause.title_screen'), () => this.toTitle()],
    ];
    items.forEach(([label, fn], i) => new Button(this, width / 2, height / 2 - 100 + i * 66, label, fn, { width: 300 }));
    this.input.keyboard?.once('keydown-ESC', () => this.resume());
  }

  /** Swap the pause menu for the inventory; the scene underneath stays paused. */
  private inventory(): void {
    this.scene.stop();
    this.scene.launch('Inventory', { under: this.under });
  }

  private resume(): void {
    this.scene.resume(this.under);
    this.scene.stop();
  }

  /** Same name, race, look and house; a fresh road and fresh dice. */
  private restart(): void {
    const s = getState();
    const next = startNewRun(s.player.name, s.player.race, s.player.look, s.player.house);
    this.scene.stop(this.under);
    this.scene.stop('Battle');
    this.scene.stop('Event');
    go(this, sceneFor(next));
  }

  private toTitle(): void {
    this.scene.stop(this.under);
    this.scene.stop('Battle');
    this.scene.stop('Event');
    go(this, 'Title');
  }
}
