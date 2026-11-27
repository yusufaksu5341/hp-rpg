import Phaser from 'phaser';
import { addPauseControl } from '../ui/kit/PauseButton';
import { boon } from '../content/boons';
import type { GameState } from '../core/state';
import { advance, getState } from '../game/session';
import { i18n, t } from '../i18n';
import { companionName } from '../content/companions';
import { claimReward, leaveStep, restChoice, shopBuy, shopPrice, type ShopItem } from '../run/flow';
import { paintingBackdrop } from '../ui/Backdrop';
import { describeBoon } from '../ui/describe';
import { Button } from '../ui/kit/Button';
import { drawPanel } from '../ui/kit/Panel';
import { drawRunHud } from '../ui/kit/RunHud';
import { CARD_H, CARD_W, spellCard } from '../ui/kit/SpellCard';
import { Tooltip } from '../ui/kit/Tooltip';
import { fonts, hex, palette } from '../ui/theme';

/** Reward, rest, shop and treasure screens: one scene, laid out by the pending step. */
export class StepScene extends Phaser.Scene {
  constructor() {
    super('Step');
  }

  create(): void {
    const state = getState();
    const p = state.pending;
    const art = p?.type === 'rest' ? 'rest' : p?.type === 'reward' ? 'battle' : 'event';
    paintingBackdrop(this, art, 0.6);
    drawRunHud(this, state, new Tooltip(this));
    addPauseControl(this);
    switch (p?.type) {
      case 'reward':
        return this.reward(state, p);
      case 'rest':
        return this.rest(state, p);
      case 'shop':
        return this.shop(state, p);
      case 'treasure':
        return this.treasure(state, p);
      default:
        advance(this, state);
    }
  }

  private heading(text: string, sub?: string): void {
    const { width } = this.scale;
    this.add.text(width / 2, 96, text, { fontFamily: fonts.display, fontSize: '38px', color: palette.bone }).setOrigin(0.5, 0);
    if (sub) this.add.text(width / 2, 150, sub, { fontFamily: fonts.body, fontSize: '22px', color: palette.goldBright }).setOrigin(0.5, 0);
  }

  /** Three spell cards in a row, centred. */
  private cards(ids: string[], y: number, onPick: ((id: string) => void) | null, footer?: (id: string) => string | undefined) {
    const { width } = this.scale;
    const gap = 30;
    const total = ids.length * CARD_W + (ids.length - 1) * gap;
    ids.forEach((id, i) => spellCard(this, width / 2 - total / 2 + i * (CARD_W + gap), y, id, onPick ? () => onPick(id) : null, footer?.(id)));
  }

  private boonPanel(id: string, x: number, y: number, w = 420): void {
    const d = describeBoon(id);
    const g = this.add.graphics();
    drawPanel(g, x, y, w, 96, { alpha: 0.95 });
    this.add.image(x + 48, y + 48, `icon-${boon(id).icon}`).setDisplaySize(56, 56).setTint(hex(palette.goldBright));
    this.add.text(x + 92, y + 18, d.title, { fontFamily: fonts.display, fontSize: '19px', color: palette.gold });
    this.add.text(x + 92, y + 50, d.lines[0] ?? '', { fontFamily: fonts.body, fontSize: '17px', color: palette.bone, wordWrap: { width: w - 110 } });
  }

  private reward(state: GameState, p: Extract<NonNullable<GameState['pending']>, { type: 'reward' }>): void {
    const { width, height } = this.scale;
    this.heading(t('reward.title'), t('reward.gold', { n: p.gold }));
    const notes = [
      ...(p.boon ? [t('reward.boon', { name: describeBoon(p.boon).title })] : []),
      ...(p.fallen?.length ? [t('reward.fallen', { names: p.fallen.map((id) => companionName(id, i18n.locale)).join(', ') })] : []),
    ];
    notes.forEach((line, i) => {
      const fallen = i === notes.length - 1 && !!p.fallen?.length;
      this.add.text(width / 2, 188 + i * 26, line, { fontFamily: fonts.body, fontSize: '20px', color: fallen ? palette.failure : palette.parchment }).setOrigin(0.5, 0);
    });
    if (p.spells.length) {
      this.add.text(width / 2, 232, t('reward.pickSpell'), { fontFamily: fonts.body, fontSize: '20px', color: palette.bone }).setOrigin(0.5, 0);
      this.cards(p.spells, 270, (id) => advance(this, claimReward(getState(), id)));
    }
    new Button(this, width / 2, height - 50, t('reward.skip'), () => advance(this, claimReward(state, null)), { width: 280, variant: 'ghost' });
  }

  private rest(state: GameState, p: Extract<NonNullable<GameState['pending']>, { type: 'rest' }>): void {
    const { width } = this.scale;
    this.heading(t('rest.title'));
    new Button(this, width / 2, 180, t('rest.heal', { n: Math.ceil(state.maxHp * 0.3) }), () => advance(this, restChoice(getState(), 'heal')), { width: 340 });
    if (p.spells.length) {
      this.add.text(width / 2, 236, t('rest.study'), { fontFamily: fonts.body, fontSize: '20px', color: palette.bone }).setOrigin(0.5, 0);
      this.cards(p.spells, 274, (id) => advance(this, restChoice(getState(), { spell: id })));
    }
  }

  private shop(state: GameState, p: Extract<NonNullable<GameState['pending']>, { type: 'shop' }>): void {
    const { width, height } = this.scale;
    this.heading(t('shop.title'));
    const buy = (item: ShopItem) => {
      if (getState().galleons < shopPrice(getState(), item)) return;
      advance(this, shopBuy(getState(), item));
    };
    const label = (item: ShopItem, sold: boolean) =>
      sold ? t('shop.sold') : t('shop.buy', { n: shopPrice(state, item) });
    this.cards(
      p.spells,
      150,
      (id) => !p.sold.includes(id) && buy({ spell: id }),
      (id) => label({ spell: id }, p.sold.includes(id)),
    );
    const y = 150 + CARD_H + 24;
    if (p.boon) {
      this.boonPanel(p.boon, width / 2 - 440, y);
      const sold = p.sold.includes(p.boon);
      const boonId = p.boon;
      new Button(this, width / 2 - 230, y + 124, label({ boon: boonId }, sold), () => !sold && buy({ boon: boonId }), { width: 200, fontSize: 18 })
        .setEnabled(!sold && state.galleons >= shopPrice(state, { boon: boonId }));
    }
    const pg = this.add.graphics();
    drawPanel(pg, width / 2 + 20, y, 420, 96, { alpha: 0.95 });
    this.add.image(width / 2 + 68, y + 48, 'icon-spell-potion').setDisplaySize(56, 56).setTint(hex(palette.success));
    this.add.text(width / 2 + 112, y + 36, t('shop.potion'), { fontFamily: fonts.body, fontSize: '19px', color: palette.bone });
    new Button(this, width / 2 + 230, y + 124, label('potion', false), () => buy('potion'), { width: 200, fontSize: 18 })
      .setEnabled(state.galleons >= shopPrice(state, 'potion') && state.hp < state.maxHp);
    new Button(this, width / 2, height - 40, t('shop.leave'), () => advance(this, leaveStep(getState())), { width: 240, variant: 'ghost' });
  }

  private treasure(_state: GameState, p: Extract<NonNullable<GameState['pending']>, { type: 'treasure' }>): void {
    const { width } = this.scale;
    this.heading(t('treasure.title'));
    if (p.boon) this.boonPanel(p.boon, width / 2 - 230, 220, 460);
    else this.add.text(width / 2, 240, t('treasure.empty'), { fontFamily: fonts.body, fontSize: '22px', color: palette.muted }).setOrigin(0.5);
    new Button(this, width / 2, 380, t(p.boon ? 'treasure.take' : 'battle.continue'), () => advance(this, leaveStep(getState())), { width: 260 });
  }
}
