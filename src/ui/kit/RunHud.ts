import Phaser from 'phaser';
import { companion, companionName } from '../../content/companions';
import { spellName } from '../../content/spells';
import { i18n } from '../../i18n';
import type { GameState } from '../../core/state';
import { addPortrait } from '../lpc/composer';
import { fonts, hex, palette } from '../theme';
import { Tooltip } from './Tooltip';
import { Button } from './Button';
import { openInventory } from './PauseButton';
import { nextLevelXp } from '../../run/progress';
import { t } from '../../i18n';

/** Top bar: portrait, name, health, Galleons, level, act and the inventory bag; companions on the right. */
export function drawRunHud(scene: Phaser.Scene, state: GameState, tooltip: Tooltip): void {
  const { width } = scene.scale;
  const g = scene.add.graphics().setDepth(20);
  g.fillStyle(hex(palette.ink), 0.82).fillRect(0, 0, width, 64);
  g.lineStyle(1, hex(palette.gold), 0.6).lineBetween(0, 64, width, 64);

  scene.add.circle(36, 32, 26, hex(palette.slate)).setStrokeStyle(2, hex(palette.gold)).setDepth(21);
  addPortrait(scene, 36, 32, state.player.look, 46).setDepth(22);
  scene.add.text(72, 8, state.player.name, { fontFamily: fonts.display, fontSize: '18px', color: palette.bone }).setDepth(21);

  // Health bar.
  const ratio = state.hp / state.maxHp;
  g.fillStyle(0x000000, 0.6).fillRect(72, 36, 160, 14);
  g.fillStyle(hex(ratio > 0.5 ? palette.success : ratio > 0.25 ? palette.gold : palette.critFailure), 1).fillRect(72, 36, 160 * ratio, 14);
  scene.add.text(152, 43, `${state.hp} / ${state.maxHp}`, { fontFamily: fonts.body, fontSize: '14px', color: palette.bone }).setOrigin(0.5).setDepth(21);
  scene.add.text(250, 34, `${state.galleons} G`, { fontFamily: fonts.display, fontSize: '18px', color: palette.goldBright }).setDepth(21);

  // Companions on the right, each with a small health bar.
  state.party.forEach((c, i) => {
    const cx = width - 40 - i * 64;
    const ring = scene.add.circle(cx, 28, 22, hex(palette.slate)).setStrokeStyle(2, hex(palette.parchment)).setDepth(21);
    addPortrait(scene, cx, 28, companion(c.id).look, 38).setDepth(22);
    const r = c.hp / c.maxHp;
    g.fillStyle(0x000000, 0.6).fillRect(cx - 22, 54, 44, 5);
    g.fillStyle(hex(r > 0.5 ? palette.success : r > 0.25 ? palette.gold : palette.critFailure), 1).fillRect(cx - 22, 54, 44 * r, 5);
    tooltip.attach(ring, () => {
      const def = companion(c.id);
      return {
        title: companionName(c.id, i18n.locale),
        lines: [def.role[i18n.locale] ?? def.role.en, `${c.hp} / ${c.maxHp} · AC ${def.ac}`, def.spells.map((sp) => spellName(sp, i18n.locale)).join(', ')],
      };
    });
  });

  // Level and experience, then the bag that opens the inventory.
  const need = nextLevelXp(state.player.level);
  scene.add
    .text(330, 10, t('inventory.level', { n: state.player.level }), { fontFamily: fonts.display, fontSize: '17px', color: palette.gold })
    .setDepth(21);
  scene.add
    .text(330, 36, need === null ? t('inventory.maxLevel') : `${state.xp ?? 0} / ${need} XP`, { fontFamily: fonts.body, fontSize: '14px', color: palette.parchment })
    .setDepth(21);
  scene.add
    .text(470, 10, t('inventory.actShort', { n: state.act ?? 1 }), { fontFamily: fonts.display, fontSize: '16px', color: palette.bone })
    .setDepth(21);
  const honour = state.honour ?? 10;
  scene.add
    .text(470, 36, t('inventory.honour', { n: honour }), { fontFamily: fonts.body, fontSize: '14px', color: honour >= 7 ? palette.parchment : palette.failure })
    .setDepth(21);
  const bag = new Button(scene, 640, 32, t('inventory.open'), () => openInventory(scene), { width: 150, height: 40, fontSize: 16 });
  bag.setDepth(22).setData('ui', true);
}
