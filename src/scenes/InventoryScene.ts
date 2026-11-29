import Phaser from 'phaser';
import { boon } from '../content/boons';
import { companion, companionName } from '../content/companions';
import { item, itemDesc, itemName } from '../content/items';
import { RACES } from '../content/races';
import { spell } from '../content/spells';
import { ABILITY_IDS, abilityModifier, type GameState } from '../core/state';
import { getState, setState } from '../game/session';
import { i18n, t } from '../i18n';
import { nextLevelXp } from '../run/progress';
import { useItemOnMap } from '../run/run';
import { describeBoon, describeSpell } from '../ui/describe';
import { Button } from '../ui/kit/Button';
import { drawPanel } from '../ui/kit/Panel';
import { Tooltip } from '../ui/kit/Tooltip';
import { addPortrait } from '../ui/lpc/composer';
import { fonts, hex, palette } from '../ui/theme';

const mod = (n: number) => (n >= 0 ? `+${n}` : String(n));

/** Character sheet: abilities, level, spells, items, boons and party. Opens over any scene. */
export class InventoryScene extends Phaser.Scene {
  private under = '';
  private tooltip!: Tooltip;

  constructor() {
    super('Inventory');
  }

  create(data: { under: string }): void {
    this.under = data.under;
    this.draw();
    this.input.keyboard?.once('keydown-ESC', () => this.close());
  }

  private draw(): void {
    this.children.removeAll(true);
    this.tooltip = new Tooltip(this);
    const state = this.liveState();
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x05040a, 0.82).setOrigin(0).setInteractive();
    const g = this.add.graphics();
    drawPanel(g, 30, 30, width - 60, height - 60);
    this.add.text(width / 2, 46, t('inventory.title'), { fontFamily: fonts.display, fontSize: '30px', color: palette.bone }).setOrigin(0.5, 0);
    this.sheet(state, 60, 100);
    this.spells(state, 470, 100);
    this.bag(state, 880, 100);
    new Button(this, width / 2, height - 66, t('inventory.close'), () => this.close(), { width: 220 });
  }

  /** Portrait, level, health and the six abilities with what each one does. */
  private sheet(state: GameState, x: number, y: number): void {
    const p = state.player;
    this.add.circle(x + 36, y + 36, 34, hex(palette.slate)).setStrokeStyle(2, hex(palette.gold));
    addPortrait(this, x + 36, y + 36, p.look, 60);
    this.add.text(x + 84, y + 4, p.name, { fontFamily: fonts.display, fontSize: '22px', color: palette.bone });
    this.add.text(x + 84, y + 34, `${t(`race.${p.race}.name`)} · ${t('inventory.level', { n: p.level })}`, { fontFamily: fonts.body, fontSize: '16px', color: palette.parchment });
    const need = nextLevelXp(p.level);
    this.add.text(x + 84, y + 56, `${state.hp}/${state.maxHp} HP · ${need === null ? t('inventory.maxLevel') : `${state.xp ?? 0}/${need} XP`} · ${state.galleons} G · ${t('inventory.honour', { n: state.honour ?? 10 })}`, {
      fontFamily: fonts.body, fontSize: '15px', color: palette.goldBright,
    });
    this.add.text(x, y + 96, t('inventory.abilities'), { fontFamily: fonts.display, fontSize: '19px', color: palette.gold });
    const start = RACES[p.race].abilities;
    ABILITY_IDS.forEach((id, i) => {
      const ry = y + 126 + i * 64;
      const score = p.abilities[id];
      const diff = score - start[id];
      this.add.text(x, ry, t(`ability.${id}`), { fontFamily: fonts.display, fontSize: '17px', color: palette.bone });
      this.add.text(x + 150, ry, `${score} (${mod(abilityModifier(score))})`, { fontFamily: fonts.display, fontSize: '17px', color: palette.goldBright });
      if (diff) this.add.text(x + 250, ry, mod(diff), { fontFamily: fonts.body, fontSize: '15px', color: diff > 0 ? palette.success : palette.failure });
      this.add.text(x, ry + 22, t(`abilityUse.${id}`), { fontFamily: fonts.body, fontSize: '12px', color: palette.parchment, wordWrap: { width: 395 } });
    });
  }

  /** Every known spell as an icon with its name; hover for the rules. */
  private spells(state: GameState, x: number, y: number): void {
    this.add.text(x, y, t('inventory.spells', { n: state.spells.length }), { fontFamily: fonts.display, fontSize: '19px', color: palette.gold });
    state.spells.forEach((id, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const sx = x + col * 200;
      const sy = y + 36 + row * 40;
      const icon = this.add.image(sx + 16, sy + 14, `icon-${spell(id).icon}`).setDisplaySize(28, 28).setTint(hex(palette.gold));
      const label = this.add.text(sx + 38, sy + 4, describeSpell(id).title.split(' · ')[0]!, { fontFamily: fonts.body, fontSize: '15px', color: palette.bone, wordWrap: { width: 160 } });
      label.setInteractive();
      this.tooltip.attach(icon.setInteractive(), () => describeSpell(id));
      this.tooltip.attach(label, () => describeSpell(id));
    });
  }

  /** Consumables (drink potions here between fights), boons and the party. */
  private bag(state: GameState, x: number, y: number): void {
    this.add.text(x, y, t('inventory.items'), { fontFamily: fonts.display, fontSize: '19px', color: palette.gold });
    const owned = Object.entries(state.items ?? {}).filter(([, n]) => n > 0);
    if (!owned.length) this.add.text(x, y + 36, t('inventory.noItems'), { fontFamily: fonts.body, fontSize: '15px', color: palette.muted });
    const inBattle = this.under === 'Battle';
    owned.forEach(([id, n], i) => {
      const iy = y + 34 + i * 46;
      const icon = this.add.image(x + 16, iy + 16, `icon-${item(id).icon}`).setDisplaySize(30, 30).setTint(hex(palette.success)).setInteractive();
      this.add.text(x + 40, iy + 6, `${itemName(id, i18n.locale)} ×${n}`, { fontFamily: fonts.body, fontSize: '15px', color: palette.bone, wordWrap: { width: 220 } });
      this.tooltip.attach(icon, () => ({ title: itemName(id, i18n.locale), lines: [itemDesc(id, i18n.locale)] }));
      const def = item(id);
      if (!inBattle && def.heal && !def.battleOnly) {
        new Button(this, x + 300, iy + 16, t('inventory.use'), () => {
          setState(useItemOnMap(getState(), id));
          this.draw();
        }, { width: 80, height: 32, fontSize: 14 }).setEnabled(state.hp < state.maxHp);
      }
    });
    const by = y + 60 + Math.max(1, owned.length) * 46;
    this.add.text(x, by, t('inventory.boons'), { fontFamily: fonts.display, fontSize: '19px', color: palette.gold });
    state.boons.forEach((id, i) => {
      const icon = this.add.image(x + 16 + (i % 7) * 42, by + 46 + Math.floor(i / 7) * 42, `icon-${boon(id).icon}`).setDisplaySize(32, 32).setTint(hex(palette.parchment));
      this.tooltip.attach(icon.setInteractive(), () => describeBoon(id));
    });
    const py = by + 110 + Math.floor(Math.max(0, state.boons.length - 1) / 7) * 42;
    this.add.text(x, py, t('inventory.party'), { fontFamily: fonts.display, fontSize: '19px', color: palette.gold });
    if (!state.party.length) this.add.text(x, py + 34, t('inventory.noParty'), { fontFamily: fonts.body, fontSize: '15px', color: palette.muted });
    state.party.forEach((c, i) => {
      const cy = py + 34 + i * 44;
      this.add.circle(x + 18, cy + 16, 18, hex(palette.slate)).setStrokeStyle(1, hex(palette.parchment));
      addPortrait(this, x + 18, cy + 16, companion(c.id).look, 32);
      this.add.text(x + 44, cy + 6, `${companionName(c.id, i18n.locale)} · ${c.hp}/${c.maxHp}`, { fontFamily: fonts.body, fontSize: '15px', color: palette.bone });
    });
  }

  /** During a battle, show health and items as they are in the fight, not as they were before it. */
  private liveState(): GameState {
    const state = getState();
    if (this.under !== 'Battle') return state;
    const battle = this.scene.get('Battle') as unknown as { live?: () => { hp: Record<string, number>; items: Record<string, number> } };
    const live = battle.live?.();
    if (!live) return state;
    return {
      ...state,
      hp: live.hp.player ?? state.hp,
      items: live.items,
      party: state.party.map((c) => ({ ...c, hp: live.hp[`companion:${c.id}`] ?? c.hp })),
    };
  }

  private close(): void {
    this.scene.resume(this.under);
    this.scene.stop();
  }
}
