import Phaser from 'phaser';
import type { SkillCheckResult } from '../../core/dice';
import { t } from '../../i18n';
import { diceRoller } from '../dice3d';
import { fonts, palette } from '../theme';

const OUTCOME_COLOR = {
  critical_success: palette.critSuccess,
  success: palette.success,
  failure: palette.failure,
  critical_failure: palette.critFailure,
} as const;

/**
 * Full-screen roll moment: dims the scene, tumbles the 3D d20(s) onto the
 * already-decided result, shows the maths, then waits for a click.
 */
export async function showDiceRoll(
  scene: Phaser.Scene,
  title: string,
  check: SkillCheckResult,
  modifier: number,
  /** Override the verdict text, e.g. "Hit" / "Miss" for attacks. */
  verdictText?: string,
  dcLabel: 'dc' | 'ac' = 'dc',
  /** Override the verdict colour (e.g. a resisted save is bad news for the caster). */
  verdictColor?: string,
): Promise<void> {
  const { width, height } = scene.scale;
  const layer = scene.add.container(0, 0).setDepth(200);
  const scrim = scene.add.rectangle(0, 0, width, height, 0x05040a, 0.85).setOrigin(0).setInteractive();
  const heading = scene.add
    .text(width / 2, height / 2 - 200, title, { fontFamily: fonts.display, fontSize: '30px', color: palette.gold })
    .setOrigin(0.5);
  layer.add([scrim, heading]);
  scene.tweens.add({ targets: scrim, alpha: { from: 0, to: 0.85 }, duration: 180 });

  const keptIndex = check.rolls.length > 1 ? check.rolls.indexOf(check.natural) : undefined;
  await diceRoller().roll({ values: check.rolls, keptIndex });

  const sign = modifier >= 0 ? '+' : '−';
  const maths = scene.add
    .text(
      width / 2,
      height / 2 + 170,
      t(dcLabel === 'ac' ? 'dice.mathsAc' : 'dice.maths', {
        natural: check.natural,
        sign,
        mod: Math.abs(modifier),
        total: check.total,
        dc: check.dc,
      }),
      { fontFamily: fonts.body, fontSize: '24px', color: palette.bone },
    )
    .setOrigin(0.5);
  const verdict = scene.add
    .text(width / 2, height / 2 + 215, verdictText ?? t(`outcome.${check.outcome}`), {
      fontFamily: fonts.display,
      fontSize: '36px',
      color: verdictColor ?? OUTCOME_COLOR[check.outcome],
    })
    .setOrigin(0.5)
    .setScale(0.6);
  const hint = scene.add
    .text(width / 2, height - 40, t('ui.continue'), { fontFamily: fonts.body, fontSize: '16px', color: palette.muted })
    .setOrigin(0.5);
  layer.add([maths, verdict, hint]);
  scene.tweens.add({ targets: verdict, scale: 1, duration: 260, ease: 'Back.Out' });

  await new Promise<void>((resolve) => {
    scene.time.delayedCall(250, () => scrim.once('pointerup', () => resolve()));
  });
  diceRoller().clear();
  layer.destroy();
}
