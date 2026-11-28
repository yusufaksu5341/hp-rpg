import Phaser from 'phaser';
import { i18n, t } from '../../i18n';
import { ENCOUNTERS } from '../../combat/encounters';
import { spellName } from '../../content/spells';
import type { ProphetDef } from '../../run/prophet';
import { fonts, hex, palette } from '../theme';

export { prophetFor } from '../../run/prophet';

/** What the story does for you, spelled out under the article (empty for plain news). */
export function prophetTip(news: ProphetDef): string {
  const e = news.effect;
  if (!e) return '';
  if (e.type === 'boss') {
    const def = ENCOUNTERS[e.encounter]!;
    const boss = def.enemies[0]!.name[i18n.locale] ?? def.enemies[0]!.name.en;
    return t('prophet.tipBoss', { boss, spell: spellName(def.weakness!, i18n.locale) });
  }
  if (e.type === 'hint') return t('prophet.tipEvent');
  if (e.type === 'prices') return t(e.percent > 0 ? 'prophet.tipPricesUp' : 'prophet.tipPricesDown', { n: Math.abs(e.percent) });
  return t('prophet.tipGalleons', { n: e.amount });
}

/** An owl drops the Daily Prophet: a front page with one headline. Click to put it down. */
export function showProphet(scene: Phaser.Scene, news: ProphetDef, act = 1): Promise<void> {
  const { width, height } = scene.scale;
  const layer = scene.add.container(0, 0).setDepth(300);
  const scrim = scene.add.rectangle(0, 0, width, height, 0x05040a, 0.6).setOrigin(0).setInteractive();
  const w = 620;
  const h = 470;
  const x = width / 2 - w / 2;
  const y = height / 2 - h / 2;
  const page = scene.add.image(width / 2, height / 2, 'art-parchment').setDisplaySize(w, h);
  const g = scene.add.graphics();
  g.lineStyle(2, hex(palette.mapInk), 0.9).strokeRect(x + 16, y + 16, w - 32, h - 32);
  g.lineStyle(1, hex(palette.mapInk), 0.7).lineBetween(x + 30, y + 112, x + w - 30, y + 112).lineBetween(x + 30, y + 118, x + w - 30, y + 118);
  const owl = scene.add.image(x + 64, y + 66, 'icon-owl').setDisplaySize(64, 64).setTint(hex(palette.mapInk));
  const mast = scene.add
    .text(width / 2 + 26, y + 46, t('prophet.masthead'), { fontFamily: fonts.display, fontSize: '40px', color: palette.mapInk })
    .setOrigin(0.5, 0);
  const date = scene.add
    .text(width / 2, y + 126, t(act >= 2 ? 'prophet.dateline2' : 'prophet.dateline'), { fontFamily: fonts.hand, fontSize: '16px', fontStyle: 'italic', color: palette.inkFaded })
    .setOrigin(0.5, 0);
  const headline = scene.add
    .text(width / 2, y + 160, news.headline[i18n.locale] ?? news.headline.en, {
      fontFamily: fonts.hand,
      fontSize: '36px',
      color: palette.mapInk,
      align: 'center',
      wordWrap: { width: w - 90 },
    })
    .setOrigin(0.5, 0);
  const body = scene.add
    .text(width / 2, headline.y + headline.height + 22, news.body[i18n.locale] ?? news.body.en, {
      fontFamily: fonts.hand,
      fontSize: '21px',
      color: palette.mapInk,
      align: 'center',
      lineSpacing: 5,
      wordWrap: { width: w - 120 },
    })
    .setOrigin(0.5, 0);
  const tipText = prophetTip(news);
  const tip = scene.add
    .text(width / 2, y + h - 70, tipText, { fontFamily: fonts.body, fontSize: '16px', color: palette.inkRed, align: 'center', wordWrap: { width: w - 100 } })
    .setOrigin(0.5);
  const hint = scene.add
    .text(width / 2, y + h - 34, t('ui.continue'), { fontFamily: fonts.body, fontSize: '15px', color: palette.inkFaded })
    .setOrigin(0.5);
  layer.add([scrim, page, g, owl, mast, date, headline, body, tip, hint]);
  layer.setAlpha(0).setScale(0.9);
  layer.setPosition((width * 0.1) / 2, (height * 0.1) / 2);
  scene.tweens.add({ targets: layer, alpha: 1, scale: 1, x: 0, y: 0, duration: 320, ease: 'Back.Out' });
  return new Promise((resolve) => {
    scene.time.delayedCall(350, () =>
      scrim.once('pointerup', () => {
        scene.tweens.add({ targets: layer, alpha: 0, duration: 180, onComplete: () => (layer.destroy(), resolve()) });
      }),
    );
  });
}
