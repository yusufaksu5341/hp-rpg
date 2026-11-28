import Phaser from 'phaser';
import { fonts, hex, palette } from '../theme';

/** Small "II" button in the top-right corner, plus the Escape key, to open the pause menu. */
export function addPauseControl(scene: Phaser.Scene): void {
  const { width } = scene.scale;
  const open = () => {
    if (scene.scene.isPaused() || scene.scene.isActive('Pause')) return;
    scene.scene.launch('Pause', { under: scene.scene.key });
    scene.scene.pause();
  };
  const btn = scene.add
    .text(width - 22, 80, 'II', { fontFamily: fonts.display, fontSize: '22px', color: palette.bone, backgroundColor: palette.night, padding: { x: 10, y: 4 } })
    .setOrigin(1, 0)
    .setDepth(400)
    .setInteractive({ useHandCursor: true });
  btn.setData('ui', true);
  btn.on('pointerover', () => btn.setColor(palette.goldBright)).on('pointerout', () => btn.setColor(palette.bone)).on('pointerup', open);
  const esc = scene.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
  esc?.on('down', open);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => esc?.removeAllListeners());
  void hex;
}

/** Open the inventory over the current scene (map, event, step or battle), pausing it. */
export function openInventory(scene: Phaser.Scene): void {
  if (scene.scene.isPaused() || scene.scene.isActive('Inventory') || scene.scene.isActive('Pause')) return;
  scene.scene.launch('Inventory', { under: scene.scene.key });
  scene.scene.pause();
}
