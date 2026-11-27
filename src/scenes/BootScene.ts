import Phaser from 'phaser';
import { DC, skillCheck, successChance, type CheckOutcome } from '../core/dice';
import { Rng } from '../core/rng';
import { randomSeed } from '../platform/seed';

const OUTCOME_TEXT: Record<CheckOutcome, { label: string; color: string }> = {
  critical_success: { label: 'KRİTİK BAŞARI!', color: '#ffd76a' },
  success: { label: 'Başarı', color: '#9fdc8a' },
  failure: { label: 'Başarısız', color: '#e08a7a' },
  critical_failure: { label: 'KRİTİK BAŞARISIZLIK!', color: '#ff5a4a' },
};

/** M0 smoke test: title screen plus a d20 check wired to the pure core rules. */
export class BootScene extends Phaser.Scene {
  private rng = new Rng(randomSeed());

  constructor() {
    super('Boot');
  }

  create(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    const serif = 'Georgia, serif';

    this.add
      .text(cx, height / 2 - 160, 'Asa ve Kader', { fontFamily: serif, fontSize: '64px', color: '#e8d9a8' })
      .setOrigin(0.5);
    this.add
      .text(cx, height / 2 - 95, 'M0 — temel iskelet', { fontFamily: serif, fontSize: '22px', color: '#9a8f78' })
      .setOrigin(0.5);

    const modifier = 2;
    const dc = DC.medium;
    const chance = Math.round(successChance(modifier, dc) * 100);
    this.add
      .text(cx, height / 2 - 20, `Tılsımlar kontrolü: d20 + ${modifier}  vs  DC ${dc}   (şans %${chance})`, {
        fontFamily: serif,
        fontSize: '22px',
        color: '#cfc4a8',
      })
      .setOrigin(0.5);

    const result = this.add
      .text(cx, height / 2 + 120, '', { fontFamily: serif, fontSize: '30px', color: '#ffffff', align: 'center' })
      .setOrigin(0.5);

    const button = this.add
      .text(cx, height / 2 + 40, '  d20 at  ', {
        fontFamily: serif,
        fontSize: '32px',
        color: '#1a1410',
        backgroundColor: '#e8d9a8',
        padding: { x: 18, y: 10 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    button.on('pointerdown', () => {
      const check = skillCheck(this.rng, { modifier, dc });
      const { label, color } = OUTCOME_TEXT[check.outcome];
      result.setColor(color).setText(`Zar: ${check.natural}  →  toplam ${check.total}\n${label}`);
    });
  }
}
