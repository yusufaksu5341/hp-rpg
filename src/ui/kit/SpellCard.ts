import Phaser from 'phaser';
import { spell } from '../../content/spells';
import { describeSpell } from '../describe';
import { fonts, hex, palette } from '../theme';
import { drawPanel } from './Panel';

export const CARD_W = 250;
export const CARD_H = 300;

/** Clickable spell card: icon, name, incantation and rules. */
export function spellCard(
  scene: Phaser.Scene,
  x: number,
  y: number,
  id: string,
  onPick: (() => void) | null,
  footer?: string,
): Phaser.GameObjects.Container {
  const d = describeSpell(id);
  const g = scene.add.graphics();
  const draw = (hover: boolean) => {
    g.clear();
    drawPanel(g, 0, 0, CARD_W, CARD_H, { alpha: 0.95, border: hover ? palette.goldBright : palette.gold });
  };
  draw(false);
  const rarity = spell(id).rarity;
  const icon = scene.add
    .image(CARD_W / 2, 52, `icon-${spell(id).icon}`)
    .setDisplaySize(64, 64)
    .setTint(hex(rarity === 'rare' ? palette.goldBright : rarity === 'uncommon' ? palette.success : palette.parchment));
  const [name, incantation] = d.title.split(' · ');
  const title = scene.add
    .text(CARD_W / 2, 96, name ?? '', { fontFamily: fonts.display, fontSize: '17px', color: palette.bone, align: 'center', wordWrap: { width: CARD_W - 24 } })
    .setOrigin(0.5, 0);
  const inc = scene.add
    .text(CARD_W / 2, title.y + title.height + 2, incantation ?? '', { fontFamily: fonts.body, fontSize: '16px', color: palette.muted, fontStyle: 'italic' })
    .setOrigin(0.5, 0);
  const body = scene.add
    .text(16, inc.y + inc.height + 8, d.lines.join('\n'), { fontFamily: fonts.body, fontSize: '16px', color: palette.parchment, lineSpacing: 2, wordWrap: { width: CARD_W - 32 } });
  // Long rules shrink to fit, so they never spill out of the card or under the footer.
  const room = CARD_H - body.y - (footer ? 40 : 14);
  for (let size = 15; body.height > room && size >= 11; size--) body.setFontSize(size);
  const parts: Phaser.GameObjects.GameObject[] = [g, icon, title, inc, body];
  if (footer) {
    parts.push(
      scene.add
        .text(CARD_W / 2, CARD_H - 12, footer, { fontFamily: fonts.display, fontSize: '16px', color: palette.goldBright, align: 'center', wordWrap: { width: CARD_W - 20 } })
        .setOrigin(0.5, 1),
    );
  }
  const card = scene.add.container(x, y, parts).setSize(CARD_W, CARD_H);
  if (onPick) {
    const zone = scene.add.zone(0, 0, CARD_W, CARD_H).setOrigin(0).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw(true)).on('pointerout', () => draw(false)).on('pointerup', onPick);
    card.add(zone);
  }
  return card;
}
