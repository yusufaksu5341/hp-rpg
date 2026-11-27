import Phaser from 'phaser';
import { DC, skillCheck, successChance } from '../core/dice';
import { Rng } from '../core/rng';
import { cycleLocale, i18n, t } from '../i18n';
import { randomSeed } from '../platform/seed';
import { diceRoller } from '../ui/dice3d';

const OUTCOME_COLOR = {
  critical_success: '#ffd76a',
  success: '#9fdc8a',
  failure: '#e08a7a',
  critical_failure: '#ff5a4a',
} as const;

/** M0 smoke test: title screen plus a d20 check wired to the pure core rules. */
export class BootScene extends Phaser.Scene {
  private rng = new Rng(randomSeed());
  private rolling = false;

  constructor() {
    super('Boot');
  }

  create(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    const serif = 'Georgia, serif';

    this.add
      .text(cx, height / 2 - 160, t('game.title'), { fontFamily: serif, fontSize: '64px', color: '#e8d9a8' })
      .setOrigin(0.5);
    this.add
      .text(cx, height / 2 - 95, t('game.subtitle'), { fontFamily: serif, fontSize: '22px', color: '#9a8f78' })
      .setOrigin(0.5);

    const modifier = 2;
    const dc = DC.medium;
    const chance = Math.round(successChance(modifier, dc) * 100);
    this.add
      .text(cx, height / 2 - 20, t('check.label', { skill: t('skill.charms'), mod: modifier, dc, chance }), {
        fontFamily: serif,
        fontSize: '22px',
        color: '#cfc4a8',
      })
      .setOrigin(0.5);

    const result = this.add
      .text(cx, height / 2 + 120, '', { fontFamily: serif, fontSize: '30px', color: '#ffffff', align: 'center' })
      .setOrigin(0.5);

    this.add
      .text(cx, height / 2 + 40, t('check.roll'), {
        fontFamily: serif,
        fontSize: '32px',
        color: '#1a1410',
        backgroundColor: '#e8d9a8',
        padding: { x: 18, y: 10 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', async () => {
        if (this.rolling) return;
        this.rolling = true;
        result.setText('');
        // The core decides the result first; the 3D dice only show it.
        const check = skillCheck(this.rng, { modifier, dc });
        await diceRoller().roll({ values: check.rolls });
        result
          .setColor(OUTCOME_COLOR[check.outcome])
          .setText(`${t('check.result', { natural: check.natural, total: check.total })}\n${t(`outcome.${check.outcome}`)}`);
        this.rolling = false;
      });

    this.add
      .text(width - 24, 24, t('menu.language', { lang: t(`lang.${i18n.locale}`) }), {
        fontFamily: serif,
        fontSize: '18px',
        color: '#9a8f78',
      })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        cycleLocale();
        diceRoller().clear();
        this.scene.restart();
      });
  }
}
