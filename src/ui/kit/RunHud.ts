import Phaser from 'phaser';
import { spell } from '../../content/spells';
import { boon } from '../../content/boons';
import type { GameState } from '../../core/state';
import { avatarTexture } from '../avatar';
import { describeBoon, describeSpell } from '../describe';
import { fonts, hex, palette } from '../theme';
import { Tooltip } from './Tooltip';

/** Top bar: portrait, name, health, Galleons, spells and boons, with tooltips. */
export function drawRunHud(scene: Phaser.Scene, state: GameState, tooltip: Tooltip): void {
  const { width } = scene.scale;
  const g = scene.add.graphics().setDepth(20);
  g.fillStyle(hex(palette.ink), 0.82).fillRect(0, 0, width, 64);
  g.lineStyle(1, hex(palette.gold), 0.6).lineBetween(0, 64, width, 64);

  const portrait = scene.add.circle(36, 32, 26, hex(palette.slate)).setStrokeStyle(2, hex(palette.gold)).setDepth(21);
  void avatarTexture(scene, state.player.avatar, 128).then((key) => {
    if (portrait.active) scene.add.image(36, 32, key).setDisplaySize(52, 52).setDepth(22);
  });
  scene.add.text(72, 8, state.player.name, { fontFamily: fonts.display, fontSize: '18px', color: palette.bone }).setDepth(21);

  // Health bar.
  const ratio = state.hp / state.maxHp;
  g.fillStyle(0x000000, 0.6).fillRect(72, 36, 160, 14);
  g.fillStyle(hex(ratio > 0.5 ? palette.success : ratio > 0.25 ? palette.gold : palette.critFailure), 1).fillRect(72, 36, 160 * ratio, 14);
  scene.add.text(152, 43, `${state.hp} / ${state.maxHp}`, { fontFamily: fonts.body, fontSize: '14px', color: palette.bone }).setOrigin(0.5).setDepth(21);
  scene.add.text(250, 34, `${state.galleons} G`, { fontFamily: fonts.display, fontSize: '18px', color: palette.goldBright }).setDepth(21);

  let x = 360;
  for (const id of state.spells) {
    const icon = scene.add.image(x, 32, `icon-${spell(id).icon}`).setDisplaySize(36, 36).setTint(hex(palette.gold)).setDepth(21);
    tooltip.attach(icon, () => describeSpell(id));
    x += 42;
  }
  x += 24;
  for (const id of state.boons) {
    const icon = scene.add.image(x, 32, `icon-${boon(id).icon}`).setDisplaySize(32, 32).setTint(hex(palette.parchment)).setDepth(21);
    tooltip.attach(icon, () => describeBoon(id));
    x += 38;
  }
}
