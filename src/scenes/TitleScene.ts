import Phaser from 'phaser';
import { continueGame, go, hasActiveRun, savesArePersistent, sceneFor } from '../game/session';
import { cycleLocale, i18n, t } from '../i18n';
import { paintingBackdrop } from '../ui/Backdrop';
import { Button } from '../ui/kit/Button';
import { fonts, palette } from '../ui/theme';

const COFFEE_URL = 'https://buymeacoffee.com/meitrysomethings';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    const { width, height } = this.scale;
    paintingBackdrop(this, 'title', 0.35);

    this.add
      .text(width / 2, 150, t('game.title'), {
        fontFamily: fonts.display,
        fontSize: '84px',
        color: palette.bone,
        stroke: palette.ink,
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setShadow(0, 4, '#000', 12, true, true);

    let y = height - 250;
    if (hasActiveRun()) {
      new Button(this, width / 2, y, t('menu.continue'), () => {
        const state = continueGame();
        if (state) go(this, sceneFor(state));
      }, { width: 280 });
      y += 70;
    }
    new Button(this, width / 2, y, t('menu.newRun'), () => go(this, 'Creator'), { width: 280 });

    if (!savesArePersistent) {
      this.add
        .text(width / 2, height - 70, t('menu.noSaves'), { fontFamily: fonts.body, fontSize: '16px', color: palette.muted })
        .setOrigin(0.5);
    }
    this.add
      .text(width / 2, height - 22, t('menu.credits'), {
        fontFamily: fonts.body,
        fontSize: '13px',
        color: palette.muted,
        align: 'center',
        wordWrap: { width: width - 80 },
      })
      .setOrigin(0.5, 1);

    // Support the developer: opens the Buy Me a Coffee page in a new tab.
    new Button(this, 130, 40, t('menu.coffee'), () => {
      window.open(COFFEE_URL, '_blank', 'noopener');
    }, { variant: 'ghost', fontSize: 18, width: 230 });

    new Button(
      this,
      width - 110,
      40,
      t('menu.language', { lang: t(`lang.${i18n.locale}`) }),
      () => {
        cycleLocale();
        this.scene.restart();
      },
      { variant: 'ghost', fontSize: 18, width: 190 },
    );
  }
}
