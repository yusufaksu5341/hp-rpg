import Phaser from 'phaser';
import { hex, palette } from '../theme';

/** Small pause button in the top-right corner, plus the Escape key, to open the pause menu. */
export function addPauseControl(scene: Phaser.Scene): void {
  const { width } = scene.scale;
  const open = () => {
    if (scene.scene.isPaused() || scene.scene.isActive('Pause')) return;
    scene.scene.launch('Pause', { under: scene.scene.key });
    scene.scene.pause();
  };
  // A round button with the usual two pause bars (the "II" text read like a 2 in the pixel font).
  const x = width - 44;
  const y = 98;
  const bg = scene.add.circle(x, y, 22, hex(palette.night), 0.92).setStrokeStyle(2, hex(palette.gold)).setDepth(400);
  const bars = scene.add.graphics().setDepth(401);
  const paint = (color: string) => {
    bars.clear().fillStyle(hex(color), 1);
    bars.fillRect(x - 8, y - 9, 6, 18).fillRect(x + 2, y - 9, 6, 18);
  };
  paint(palette.bone);
  bg.setInteractive({ useHandCursor: true });
  bg.setData('ui', true);
  bg.on('pointerover', () => (paint(palette.goldBright), bg.setStrokeStyle(2, hex(palette.goldBright))))
    .on('pointerout', () => (paint(palette.bone), bg.setStrokeStyle(2, hex(palette.gold))))
    .on('pointerup', open);
  const esc = scene.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
  esc?.on('down', open);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => esc?.removeAllListeners());
}

/** Open the inventory over the current scene (map, event, step or battle), pausing it. */
export function openInventory(scene: Phaser.Scene): void {
  if (scene.scene.isPaused() || scene.scene.isActive('Inventory') || scene.scene.isActive('Pause')) return;
  scene.scene.launch('Inventory', { under: scene.scene.key });
  scene.scene.pause();
}
