import Phaser from 'phaser';
import { BattleScene } from './scenes/BattleScene';
import { CreatorScene } from './scenes/CreatorScene';
import { EventScene } from './scenes/EventScene';
import { MapScene } from './scenes/MapScene';
import { InventoryScene } from './scenes/InventoryScene';
import { PauseScene } from './scenes/PauseScene';
import { PreloadScene } from './scenes/PreloadScene';
import { RunEndScene } from './scenes/RunEndScene';
import { StepScene } from './scenes/StepScene';
import { TitleScene } from './scenes/TitleScene';
import { installDisplayCaps } from './ui/displayCaps';
import { palette } from './ui/theme';

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

async function start(): Promise<void> {
  // Phaser draws text to canvas, so web fonts must be ready before the first scene.
  await Promise.allSettled([document.fonts.load('400 20px "Pixelify Sans"'), document.fonts.load('700 20px "Pixelify Sans"')]);
  document.documentElement.lang = (await import('./i18n')).i18n.locale;
  installDisplayCaps();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: palette.ink,
    // Pixel art: no smoothing when scaling, and snap to whole pixels.
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [PreloadScene, TitleScene, CreatorScene, MapScene, EventScene, BattleScene, StepScene, RunEndScene, PauseScene, InventoryScene],
  });
  // Dev-only handle for debugging in the browser console; stripped from production builds.
  if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
}

void start();
