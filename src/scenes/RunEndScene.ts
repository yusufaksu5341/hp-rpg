import Phaser from 'phaser';
import { getState, saves } from '../game/session';
import { t } from '../i18n';
import { paintingBackdrop } from '../ui/Backdrop';
import { avatarTexture } from '../ui/avatar';
import { Button } from '../ui/kit/Button';
import { fonts, palette } from '../ui/theme';

/** Run summary after death or after beating the boss. */
export class RunEndScene extends Phaser.Scene {
  constructor() {
    super('RunEnd');
  }

  create(): void {
    const state = getState();
    const won = state.status === 'won';
    const { width, height } = this.scale;
    paintingBackdrop(this, won ? 'title' : 'boss', 0.55);
    void avatarTexture(this, state.player.avatar, 256).then((key) => this.add.image(width / 2, 220, key).setDisplaySize(200, 200));
    this.add.text(width / 2, 360, t(won ? 'end.won' : 'end.dead'), { fontFamily: fonts.display, fontSize: '44px', color: palette.bone }).setOrigin(0.5);
    if (won) this.add.text(width / 2, 416, t('end.wonSub'), { fontFamily: fonts.body, fontSize: '22px', color: palette.parchment }).setOrigin(0.5);
    this.add
      .text(width / 2, 456, t('end.summary', { floor: (state.position?.row ?? -1) + 1, spells: state.spells.length, boons: state.boons.length }), {
        fontFamily: fonts.body,
        fontSize: '20px',
        color: palette.goldBright,
      })
      .setOrigin(0.5);
    new Button(this, width / 2, height - 120, t('end.again'), () => {
      saves.delete('auto');
      this.scene.start('Title');
    }, { width: 300 });
  }
}
