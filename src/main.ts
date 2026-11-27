import Phaser from 'phaser';
import { BattleScene } from './scenes/BattleScene';
import { RaceSelectScene } from './scenes/RaceSelectScene';
import { StoryScene } from './scenes/StoryScene';
import { TitleScene } from './scenes/TitleScene';
import { installDisplayCaps } from './ui/displayCaps';
import { palette } from './ui/theme';

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

async function start(): Promise<void> {
  // Phaser draws text to canvas, so web fonts must be ready before the first scene.
  await Promise.allSettled([
    document.fonts.load('700 32px Cinzel'),
    document.fonts.load('400 20px "EB Garamond"'),
    document.fonts.load('italic 400 20px "EB Garamond"'),
  ]);
  document.documentElement.lang = (await import('./i18n')).i18n.locale;
  installDisplayCaps();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: palette.ink,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [TitleScene, RaceSelectScene, StoryScene, BattleScene],
  });
  // Dev-only handle for debugging in the browser console; stripped from production builds.
  if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
}

void start();
