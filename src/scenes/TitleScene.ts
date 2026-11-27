import Phaser from 'phaser';
import { ASSETS } from '../content/assets';
import { continueGame, hasAutosave, savesArePersistent } from '../game/session';
import { cycleLocale, i18n, t } from '../i18n';
import { drawBackdrop, vignette } from '../ui/Backdrop';
import { Button } from '../ui/kit/Button';
import { fonts, palette } from '../ui/theme';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  preload(): void {
    if (ASSETS.titleBg) this.load.image('title-bg', ASSETS.titleBg);
  }

  create(): void {
    const { width, height } = this.scale;
    if (this.textures.exists('title-bg')) {
      this.add.image(width / 2, height / 2, 'title-bg').setDisplaySize(width, height).setDepth(-10);
    } else {
      drawBackdrop(this, 'title');
    }
    vignette(this);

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

    let y = height - 230;
    if (hasAutosave()) {
      new Button(this, width / 2, y, t('menu.continue'), () => {
        if (continueGame()) this.scene.start('Story');
      }, { width: 280 });
      y += 70;
    }
    new Button(this, width / 2, y, t('menu.newGame'), () => this.scene.start('RaceSelect'), { width: 280 });

    if (!savesArePersistent) {
      this.add
        .text(width / 2, height - 40, t('menu.noSaves'), { fontFamily: fonts.body, fontSize: '16px', color: palette.muted })
        .setOrigin(0.5);
    }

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
