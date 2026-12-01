import Phaser from 'phaser';
import { addPauseControl } from '../ui/kit/PauseButton';
import { boon } from '../content/boons';
import type { GameState } from '../core/state';
import { advance, getState } from '../game/session';
import { i18n, t } from '../i18n';
import { companionName } from '../content/companions';
import { claimReward, leaveStep, restChoice, shopBuy, shopPrice, type ShopItem } from '../run/flow';
import { XP_FOR, claimLevelUp, levelHp } from '../run/progress';
import { REST_HEAL, REST_HEAL_LATE } from '../run/run';
import { item, itemDesc, itemName } from '../content/items';
import { spell } from '../content/spells';
import { ABILITY_IDS } from '../core/state';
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
      case 'levelup':
        return this.levelUp(state, p);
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
    this.heading(t('reward.title'), `${t('reward.gold', { n: p.gold })} · ${t('reward.xp', { n: XP_FOR[p.tier] })}`);
    const notes = [
      ...(p.boon ? [t('reward.boon', { name: describeBoon(p.boon).title })] : []),
      ...(p.left?.length ? [t('reward.left', { names: p.left.map((id) => companionName(id, i18n.locale)).join(', ') })] : []),
      ...(p.fallen?.length ? [t('reward.fallen', { names: p.fallen.map((id) => companionName(id, i18n.locale)).join(', ') })] : []),
    ];
    const bad = (p.left?.length ? 1 : 0) + (p.fallen?.length ? 1 : 0);
    notes.forEach((line, i) => {
      const fallen = i >= notes.length - bad;
      this.add.text(width / 2, 188 + i * 26, line, { fontFamily: fonts.body, fontSize: '20px', color: fallen ? palette.failure : palette.parchment }).setOrigin(0.5, 0);
    });
    if (p.spells.length) {
      this.add.text(width / 2, 232, t('reward.pickSpell'), { fontFamily: fonts.body, fontSize: '20px', color: palette.bone }).setOrigin(0.5, 0);
      this.cards(p.spells, 270, (id) => advance(this, claimReward(getState(), id)), (id) => (spell(id).unforgivable ? t('spell.unforgivableWarn') : undefined));
    }
    new Button(this, width / 2, height - 50, t(p.spells.length ? 'reward.skip' : 'battle.continue'), () => advance(this, claimReward(state, null)), { width: 280, variant: 'ghost' });
  }

  private rest(state: GameState, p: Extract<NonNullable<GameState['pending']>, { type: 'rest' }>): void {
    const { width } = this.scale;
    this.heading(t('rest.title'));
    new Button(this, width / 2, 180, t('rest.heal', { n: Math.ceil(state.maxHp * ((state.act ?? 1) >= 2 ? REST_HEAL_LATE : REST_HEAL)) }), () => advance(this, restChoice(getState(), 'heal')), { width: 340 });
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
    // Two consumables on the shelf; they never sell out.
    (p.items ?? []).forEach((id, i) => {
      const x = width / 2 + 20;
      const iy = y + i * 64;
      const pg = this.add.graphics();
      drawPanel(pg, x, iy, 420, 56, { alpha: 0.95 });
      this.add.image(x + 30, iy + 28, `icon-${item(id).icon}`).setDisplaySize(36, 36).setTint(hex(palette.success));
      this.add.text(x + 58, iy + 8, itemName(id, i18n.locale), { fontFamily: fonts.display, fontSize: '16px', color: palette.gold });
      this.add.text(x + 58, iy + 30, `${t('inventory.have', { n: state.items[id] ?? 0 })}`, { fontFamily: fonts.body, fontSize: '14px', color: palette.parchment });
      const tip = this.add.zone(x, iy, 300, 56).setOrigin(0).setInteractive();
      this.tooltipFor(tip, itemName(id, i18n.locale), itemDesc(id, i18n.locale));
      new Button(this, x + 350, iy + 28, label({ item: id }, false), () => buy({ item: id }), { width: 120, height: 40, fontSize: 15 })
        .setEnabled(state.galleons >= shopPrice(state, { item: id }));
    });
    new Button(this, width / 2, height - 40, t('shop.leave'), () => advance(this, leaveStep(getState())), { width: 240, variant: 'ghost' });
  }

  private tooltip?: Tooltip;

  private tooltipFor(target: Phaser.GameObjects.GameObject, title: string, line: string): void {
    this.tooltip ??= new Tooltip(this);
    this.tooltip.attach(target, () => ({ title, lines: [line] }));
  }

  /** A new level: pick one ability to raise. Each card says what it helps with. */
  private levelUp(state: GameState, p: Extract<NonNullable<GameState['pending']>, { type: 'levelup' }>): void {
    const { width } = this.scale;
    this.heading(t('levelup.title', { n: p.level }), t('levelup.sub', { hp: levelHp(state) }));
    const w = 250;
    const h = 150;
    ABILITY_IDS.forEach((id, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = width / 2 - (3 * w + 2 * 24) / 2 + col * (w + 24);
      const y = 210 + row * (h + 24);
      const score = state.player.abilities[id];
      const g = this.add.graphics();
      drawPanel(g, x, y, w, h, { alpha: 0.95 });
      this.add.text(x + 18, y + 14, t(`ability.${id}`), { fontFamily: fonts.display, fontSize: '22px', color: palette.gold });
      this.add.text(x + w - 18, y + 14, `${score} → ${score + 1}`, { fontFamily: fonts.display, fontSize: '20px', color: palette.goldBright }).setOrigin(1, 0);
      this.add.text(x + 18, y + 52, t(`abilityUse.${id}`), { fontFamily: fonts.body, fontSize: '15px', color: palette.bone, wordWrap: { width: w - 36 } });
      const zone = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => g.clear() && drawPanel(g, x, y, w, h, { alpha: 1, border: palette.goldBright }));
      zone.on('pointerout', () => g.clear() && drawPanel(g, x, y, w, h, { alpha: 0.95 }));
      zone.on('pointerup', () => advance(this, claimLevelUp(getState(), id)));
    });
  }

  private treasure(_state: GameState, p: Extract<NonNullable<GameState['pending']>, { type: 'treasure' }>): void {
    const { width } = this.scale;
    this.heading(t('treasure.title'));
    if (p.boon) this.boonPanel(p.boon, width / 2 - 230, 220, 460);
    else this.add.text(width / 2, 240, t('treasure.empty'), { fontFamily: fonts.body, fontSize: '22px', color: palette.muted }).setOrigin(0.5);
    new Button(this, width / 2, 380, t(p.boon ? 'treasure.take' : 'battle.continue'), () => advance(this, leaveStep(getState())), { width: 260 });
  }
}
