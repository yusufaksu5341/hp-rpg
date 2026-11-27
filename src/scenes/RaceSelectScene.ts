import Phaser from 'phaser';
import { RACES, RACE_ORDER } from '../content/races';
import type { RaceId } from '../core/state';
import { startNewGame } from '../game/session';
import { t } from '../i18n';
import { drawBackdrop, vignette } from '../ui/Backdrop';
import { Button } from '../ui/kit/Button';
import { drawPanel } from '../ui/kit/Panel';
import { fonts, palette } from '../ui/theme';

const CARD_W = 250;
const CARD_H = 150;

export class RaceSelectScene extends Phaser.Scene {
  private selected: RaceId = 'human_wizard';
  private cards = new Map<RaceId, Phaser.GameObjects.Graphics>();
  private detailName!: Phaser.GameObjects.Text;
  private detailFate!: Phaser.GameObjects.Text;
  private detailSkills!: Phaser.GameObjects.Text;
  private nameInput!: HTMLInputElement;
  private begin!: Button;

  constructor() {
    super('RaceSelect');
  }

  create(): void {
    const { width } = this.scale;
    drawBackdrop(this, 'night');
    vignette(this);

    this.add.text(60, 40, t('race.title'), { fontFamily: fonts.display, fontSize: '44px', color: palette.bone });
    this.add.text(60, 100, t('race.subtitle'), { fontFamily: fonts.body, fontSize: '22px', color: palette.muted, fontStyle: 'italic' });

    RACE_ORDER.forEach((id, i) => {
      const x = 60 + (i % 3) * (CARD_W + 20);
      const y = 160 + Math.floor(i / 3) * (CARD_H + 20);
      this.makeCard(id, x, y);
    });

    // Detail panel on the right.
    const px = 60 + 3 * (CARD_W + 20) + 10;
    const pw = width - px - 50;
    const panel = this.add.graphics();
    drawPanel(panel, px, 160, pw, 470);
    this.detailName = this.add.text(px + 28, 186, '', { fontFamily: fonts.display, fontSize: '26px', color: palette.gold, wordWrap: { width: pw - 56 } });
    this.detailFate = this.add.text(px + 28, 236, '', { fontFamily: fonts.body, fontSize: '21px', color: palette.bone, lineSpacing: 5, wordWrap: { width: pw - 56 } });
    this.detailSkills = this.add.text(px + 28, 380, '', { fontFamily: fonts.body, fontSize: '18px', color: palette.muted, wordWrap: { width: pw - 56 } });

    this.add.text(px + 28, 466, t('race.nameLabel'), { fontFamily: fonts.display, fontSize: '18px', color: palette.muted });
    this.nameInput = this.createNameInput(px + 28, 494, pw - 56);
    this.begin = new Button(this, px + pw / 2, 590, t('race.begin'), () => this.start(), { width: pw - 56 });

    this.select(this.selected);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.nameInput.remove());
  }

  private makeCard(id: RaceId, x: number, y: number): void {
    const playable = RACES[id].playable;
    const g = this.add.graphics();
    this.cards.set(id, g);
    this.add.text(x + 18, y + 16, t(`race.${id}.name`), {
      fontFamily: fonts.display,
      fontSize: '19px',
      color: playable ? palette.bone : palette.muted,
      wordWrap: { width: CARD_W - 36 },
    });
    this.add.text(x + 18, y + 62, playable ? t(`race.${id}.tagline`) : t('race.locked'), {
      fontFamily: fonts.body,
      fontSize: '17px',
      color: palette.muted,
      fontStyle: playable ? 'normal' : 'italic',
      wordWrap: { width: CARD_W - 36 },
    });
    const zone = this.add.zone(x, y, CARD_W, CARD_H).setOrigin(0);
    if (playable) zone.setInteractive({ useHandCursor: true }).on('pointerup', () => this.select(id));
    g.setData('rect', { x, y });
  }

  private select(id: RaceId): void {
    this.selected = id;
    for (const [rid, g] of this.cards) {
      const { x, y } = g.getData('rect') as { x: number; y: number };
      g.clear();
      drawPanel(g, x, y, CARD_W, CARD_H, {
        alpha: RACES[rid].playable ? 0.92 : 0.5,
        border: rid === id ? palette.goldBright : palette.slateLight,
      });
    }
    this.detailName.setText(t(`race.${id}.name`));
    // Long names wrap to two lines; keep the fate text below them.
    this.detailFate.setY(this.detailName.y + this.detailName.height + 14).setText(t(`race.${id}.fate`));
    const skills = RACES[id].proficiencies.map((s) => t(`skill.${s}`)).join(', ');
    this.detailSkills.setText(t('race.proficient', { skills }));
  }

  /** Real DOM input so typing, IME and mobile keyboards just work. */
  private createNameInput(x: number, y: number, w: number): HTMLInputElement {
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 24;
    input.placeholder = t('race.namePlaceholder');
    input.setAttribute('aria-label', t('race.nameLabel'));
    Object.assign(input.style, {
      position: 'absolute',
      font: `20px ${fonts.body}`,
      color: palette.bone,
      background: palette.ink,
      border: `1px solid ${palette.gold}`,
      borderRadius: '4px',
      padding: '6px 10px',
      boxSizing: 'border-box',
      zIndex: '5',
    });
    const place = () => {
      const canvas = this.game.canvas.getBoundingClientRect();
      const host = (this.game.canvas.parentElement ?? document.body).getBoundingClientRect();
      const s = canvas.width / this.scale.width;
      Object.assign(input.style, {
        left: `${canvas.left - host.left + x * s}px`,
        top: `${canvas.top - host.top + y * s}px`,
        width: `${w * s}px`,
        fontSize: `${20 * s}px`,
      });
    };
    this.game.canvas.parentElement?.appendChild(input);
    place();
    this.scale.on(Phaser.Scale.Events.RESIZE, place);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, place));
    input.addEventListener('input', () => this.begin?.setEnabled(input.value.trim().length > 0));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && input.value.trim()) this.start();
    });
    queueMicrotask(() => this.begin.setEnabled(false));
    return input;
  }

  private start(): void {
    const name = this.nameInput.value.trim();
    if (!name || !RACES[this.selected].playable) return;
    startNewGame(name, this.selected);
    this.scene.start('Story');
  }
}
