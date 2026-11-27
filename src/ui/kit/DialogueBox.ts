import Phaser from 'phaser';
import { t } from '../../i18n';
import { fonts, palette } from '../theme';
import { Button } from './Button';
import { drawPanel } from './Panel';

export interface ChoiceItem {
  text: string;
  /** Small odds line under the choice, e.g. "Charms · DC 15 · 60%". */
  badge?: string;
}

const CHARS_PER_SECOND = 70;

/**
 * Bottom-of-screen narration box. Lines type out, a click completes the line,
 * a second click advances. Choices replace the "continue" prompt.
 */
export class DialogueBox extends Phaser.GameObjects.Container {
  private readonly speaker: Phaser.GameObjects.Text;
  private readonly bodyText: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly frame: Phaser.GameObjects.Graphics;
  private choiceButtons: Button[] = [];
  private typing?: Phaser.Time.TimerEvent;
  private readonly boxW: number;
  private readonly baseH: number;

  constructor(scene: Phaser.Scene) {
    const { width, height } = scene.scale;
    const w = width - 120;
    const h = 210;
    super(scene, 60, height - h - 24);
    this.boxW = w;
    this.baseH = h;
    this.frame = scene.add.graphics();
    drawPanel(this.frame, 0, 0, w, h);
    this.speaker = scene.add.text(32, 20, '', {
      fontFamily: fonts.display,
      fontSize: '22px',
      color: palette.gold,
    });
    this.bodyText = scene.add.text(32, 56, '', {
      fontFamily: fonts.body,
      fontSize: '24px',
      color: palette.bone,
      lineSpacing: 6,
      wordWrap: { width: w - 64 },
    });
    this.hint = scene.add
      .text(w - 28, h - 22, t('ui.continue'), { fontFamily: fonts.body, fontSize: '16px', color: palette.muted })
      .setOrigin(1, 1)
      .setVisible(false);
    this.add([this.frame, this.speaker, this.bodyText, this.hint]);
    this.setDepth(5);
    scene.add.existing(this);
  }

  /** Type a line out; resolves after the player clicks past it. */
  showLine(speaker: string | undefined, text: string): Promise<void> {
    this.clearChoices();
    this.resize(this.baseH);
    this.speaker.setText(speaker ?? '');
    this.bodyText.setY(speaker ? 56 : 32).setStyle({ fontStyle: speaker ? 'normal' : 'italic' });
    this.bodyText.setText('');
    this.hint.setVisible(false);

    return new Promise((resolve) => {
      let shown = 0;
      const finish = () => {
        this.typing?.remove();
        this.typing = undefined;
        this.bodyText.setText(text);
        this.hint.setVisible(true);
      };
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reduced) finish();
      else
        this.typing = this.scene.time.addEvent({
          delay: 1000 / CHARS_PER_SECOND,
          repeat: text.length - 1,
          callback: () => {
            shown++;
            this.bodyText.setText(text.slice(0, shown));
            if (shown >= text.length) finish();
          },
        });

      const onClick = () => {
        if (this.typing) {
          finish();
          return;
        }
        this.scene.input.off('pointerup', onClick);
        this.scene.input.keyboard?.off('keydown-SPACE', onClick);
        resolve();
      };
      // Defer so the click that triggered this line does not also skip it.
      this.scene.time.delayedCall(0, () => {
        this.scene.input.on('pointerup', onClick);
        this.scene.input.keyboard?.on('keydown-SPACE', onClick);
      });
    });
  }

  /** Show choices under the current text; resolves with the picked index. */
  showChoices(choices: ChoiceItem[]): Promise<number> {
    this.clearChoices();
    this.hint.setVisible(false);
    const top = this.bodyText.y + this.bodyText.height + 18;
    return new Promise((resolve) => {
      let y = top;
      choices.forEach((choice, i) => {
        const label = choice.badge ? `${i + 1}. ${choice.text}\n     ${choice.badge}` : `${i + 1}. ${choice.text}`;
        const btn = new Button(
          this.scene,
          this.boxW / 2,
          0,
          label,
          () => {
            this.clearChoices();
            resolve(i);
          },
          { width: this.boxW - 48, fontSize: 21, variant: 'ghost', align: 'left' },
        );
        btn.setY(y + btn.buttonHeight / 2);
        y += btn.buttonHeight + 6;
        this.add(btn);
        this.choiceButtons.push(btn);
      });
      this.resize(Math.max(this.baseH, y + 20));
    });
  }

  private clearChoices(): void {
    for (const b of this.choiceButtons) b.destroy();
    this.choiceButtons = [];
  }

  /** Grow upward so the box keeps its bottom edge. */
  private resize(h: number): void {
    const bottom = this.scene.scale.height - 24;
    this.setY(bottom - h);
    this.frame.clear();
    drawPanel(this.frame, 0, 0, this.boxW, h);
    this.hint.setY(h - 22);
  }
}
