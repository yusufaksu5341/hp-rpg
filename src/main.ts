import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { palette } from './ui/theme';

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

async function start(): Promise<void> {
  // Phaser draws text to canvas, so web fonts must be ready before the first scene.
  await Promise.allSettled([
    document.fonts.load('700 32px Cinzel'),
    document.fonts.load('400 20px "EB Garamond"'),
  ]);
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: palette.ink,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [BootScene],
  });
}

void start();
