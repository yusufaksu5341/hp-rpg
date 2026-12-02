import Phaser from 'phaser';
import { addPauseControl } from '../ui/kit/PauseButton';
import { enemyIntents, enemyTurn, type AiEvent } from '../combat/ai';
import {
  alive,
  attack,
  canAttack,
  canStillAct,
  cast,
  castProblem,
  currentUnit,
  endTurn,
  moveUnit,
  pathTo,
  previewHits,
  strikeDamage,
  strikeDice,
  strikeRange,
  type Bonus,
  type Hit,
  reachableTiles,
  type AttackOutcome,
  type BattleState,
  type CastOutcome,
  type Statuses,
  type Unit,
  turnOrder,
} from '../combat/battle';
import { ENCOUNTERS, buildBattle } from '../combat/encounters';
import { spell, spellCost, spellName } from '../content/spells';
import { Rng } from '../core/rng';
import type { GameState } from '../core/state';
import { advance, getState } from '../game/session';
import { i18n, t } from '../i18n';
import { finishBattle } from '../run/flow';
import { addCharacter, playCast, type Facing } from '../ui/lpc/composer';
import { castFx, ensureWandTexture, wandFlight } from '../ui/vfx';
import { itemProblem, useItem } from '../combat/items';
import { item, itemDesc, itemName } from '../content/items';
import { paintingBackdrop } from '../ui/Backdrop';
import { describeSpell } from '../ui/describe';
import { Button } from '../ui/kit/Button';
import { showDiceRoll } from '../ui/kit/DicePanel';
import { Tooltip } from '../ui/kit/Tooltip';
import { fonts, hex, palette } from '../ui/theme';
import { BATTLE_DONE, type BattleDone } from './EventScene';

const TILE = 80;
const STATUS_ICON: Record<keyof Statuses, string> = {
  steadfast: 'spell-shield',
  stunned: 'spell-stun',
  petrified: 'spell-ghost',
  disarmed: 'spell-swirl',
  silenced: 'spell-ghost',
  slowed: 'spell-feather',
  bound: 'spell-vine',
  frightened: 'spell-skull',
  blinded: 'spell-light',
  sundered: 'spell-break',
  dancing: 'spell-spark',
  burning: 'spell-fire',
  bleeding: 'spell-break',
  hidden: 'foe-mask',
  reflecting: 'spell-shield',
  animagus: 'foe-wolf',
  shield: 'spell-shield',
  confused: 'spell-swirl',
  lucky: 'spell-sparkles',
  enraged: 'spell-fire',
  frozen: 'spell-ice',
  prone: 'spell-push',
  hoisted: 'spell-feather',
  agony: 'spell-skull',
  cursed: 'spell-break',
  warded: 'spell-light',
  bats: 'spell-bat',
  sapped: 'spell-skull',
  rooted: 'spell-vine',
  roped: 'spell-vine',
  imperius: 'spell-swirl',
  dazzled: 'spell-firework',
};
/** Good conditions are drawn green, bad ones gold. */
const GOOD: (keyof Statuses)[] = ['shield', 'steadfast', 'hidden', 'reflecting', 'animagus', 'lucky', 'warded'];

interface BattleData {
  encounterId?: string;
  fromEvent?: boolean;
  state?: GameState;
}

type Action = 'strike' | string;

/** Draws the grid battle and drives turns; all rules come from src/combat. */
export class BattleScene extends Phaser.Scene {
  private state!: BattleState;
  private run!: GameState;
  private rng!: Rng;
  private fromEvent = false;
  private ox = 0;
  private oy = 0;
  private highlight!: Phaser.GameObjects.Graphics;
  private tokens = new Map<string, Phaser.GameObjects.Container>();
  private header!: Phaser.GameObjects.Text;
  private order!: Phaser.GameObjects.Container;
  /** Rock sprites by tile, so Reducto can blow them away. */
  private rocks = new Map<string, Phaser.GameObjects.GameObject[]>();
  private hint!: Phaser.GameObjects.Text;
  private bar!: Phaser.GameObjects.Container;
  private endTurnBtn!: Button;
  private tooltip!: Tooltip;
  private action: Action = 'strike';
  /** Willpower to spend on the next spell. */
  private empower = 0;
  /** Enemy whose full plan (path and target line) is shown while hovered. */
  private hoverEnemy: string | null = null;
  private overlay!: Phaser.GameObjects.Container;
  /** Dropped wands lying on the ground. */
  private groundItems!: Phaser.GameObjects.Container;
  /** Action, bonus action and movement left, above the bar. */
  private economy!: Phaser.GameObjects.Text;
  private busy = false;
  private finished = false;

  constructor() {
    super('Battle');
  }

  create(data: BattleData): void {
    this.fromEvent = !!data.fromEvent;
    this.run = data.state ?? getState();
    const pending = this.run.pending;
    const encounterId = data.encounterId ?? (pending?.type === 'battle' ? pending.encounterId : undefined);
    const def = encounterId ? ENCOUNTERS[encounterId] : undefined;
    if (!def) throw new Error(`Unknown encounter ${encounterId}`);
    this.state = buildBattle(def, this.run, i18n.locale);
    this.rng = Rng.fromState(this.run.rngState);
    this.tokens.clear();
    this.rocks.clear();
    this.busy = false;
    this.finished = false;
    this.action = 'strike';
    this.empower = 0;

    const { width, height } = this.scale;
    paintingBackdrop(this, def.tier === 'boss' ? 'boss' : 'battle', 0.5);
    this.tooltip = new Tooltip(this);
    ensureWandTexture(this);
    addPauseControl(this);
    this.ox = Math.round((width - def.width * TILE) / 2);
    this.oy = 100;

    // Banner Saga style ground: the painting shows through, with a faint grid and
    // obstacles drawn as rocks, trees and graves instead of coloured squares.
    const ground = this.add.graphics();
    ground.fillStyle(0x000000, 0.28).fillRect(this.ox - 10, this.oy - 10, def.width * TILE + 20, def.height * TILE + 20);
    ground.lineStyle(1, hex(palette.bone), 0.1);
    for (let x = 0; x <= def.width; x++) ground.lineBetween(this.ox + x * TILE, this.oy, this.ox + x * TILE, this.oy + def.height * TILE);
    for (let y = 0; y <= def.height; y++) ground.lineBetween(this.ox, this.oy + y * TILE, this.ox + def.width * TILE, this.oy + y * TILE);
    const props = ['obs-stones', 'obs-tree', 'obs-deadwood', 'obs-tomb'];
    this.state.blocked.forEach(([bx, by], i) => {
      const [cx, cy] = this.tileCenter(bx, by);
      const shadow = this.add.ellipse(cx, cy + 24, 56, 16, 0x000000, 0.35).setDepth(1 + by);
      const rock = this.add
        .image(cx, cy + 4, `icon-${props[(bx * 7 + by * 3 + i) % props.length]}`)
        .setDisplaySize(60, 60)
        .setTint(hex(palette.slateLight))
        .setDepth(1.5 + by);
      this.rocks.set(`${bx},${by}`, [shadow, rock]);
    });
    this.highlight = this.add.graphics();
    this.groundItems = this.add.container(0, 0).setDepth(1.8);
    this.overlay = this.add.container(0, 0).setDepth(30);

    this.header = this.add.text(this.ox, 24, '', { fontFamily: fonts.display, fontSize: '24px', color: palette.bone });
    this.hint = this.add.text(this.ox, 58, t('battle.hint'), { fontFamily: fonts.body, fontSize: '17px', color: palette.parchment });
    this.endTurnBtn = new Button(this, width - 110, height - 52, t('battle.endTurn'), () => this.onEndTurn(), { width: 180, fontSize: 18 });
    this.bar = this.add.container(0, 0);
    this.order = this.add.container(24, 108);
    this.economy = this.add.text(40, height - 104, '', { fontFamily: fonts.display, fontSize: '17px', color: palette.bone, stroke: palette.ink, strokeThickness: 4 });

    for (const u of this.state.units) this.tokens.set(u.id, this.makeToken(u));
    this.input.on('pointerup', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.some((o) => o.getData('ui'))) return;
      void this.onClick(p);
    });
    this.refresh();
  }

  /** Health and items as they stand mid-fight, for the inventory opened from the pause menu. */
  live(): { hp: Record<string, number>; items: Record<string, number> } {
    return { hp: Object.fromEntries(this.state.units.map((u) => [u.id, u.hp])), items: this.state.items };
  }

  private tileCenter(x: number, y: number): [number, number] {
    return [this.ox + x * TILE + TILE / 2, this.oy + y * TILE + TILE / 2];
  }

  /** People hold wands; Dementors, Inferi, werewolves and spiders do not. */
  private holdsWand(u: Unit): boolean {
    const l = u.look;
    return !!l && l.body !== 'zombie' && l.body !== 'skeleton' && l.head !== 'wolf';
  }

  /** World position of the wand tip (or the chest, for creatures without one). */
  private wandTip(id: string): [number, number] {
    const c = this.tokens.get(id)!;
    const wand = c.getData('wand') as Phaser.GameObjects.Image | undefined;
    if (!wand) return [c.x, c.y - 20];
    const len = wand.displayHeight;
    const a = Phaser.Math.DegToRad(wand.angle);
    return [c.x + wand.x + Math.sin(a) * len, c.y + wand.y - Math.cos(a) * len];
  }

  /** Flick the wand forward and back while the body plays its cast animation. */
  private swingWand(id: string): void {
    const c = this.tokens.get(id);
    const wand = c?.getData('wand') as Phaser.GameObjects.Image | undefined;
    if (!wand) return;
    const base = wand.angle;
    const dir = Math.sign(base) || 1;
    this.tweens.add({ targets: wand, angle: base + dir * 35, duration: 120, yoyo: true, ease: 'Quad.Out' });
    const [tx, ty] = this.wandTip(id);
    const glow = this.add.circle(tx, ty, 6, 0xffffff, 0.9).setDepth(61);
    this.tweens.add({ targets: glow, scale: 2.2, alpha: 0, duration: 300, onComplete: () => glow.destroy() });
  }

  /** Body animation, wand flick and the spell's own effect flying to the target. */
  private async castVisual(actorId: string, targetId: string, effect: string, opts: { radius?: number } = {}): Promise<void> {
    const body = this.animateCast(actorId);
    this.swingWand(actorId);
    await new Promise((r) => this.time.delayedCall(150, r));
    const t = this.tokens.get(targetId)!;
    await castFx(this, effect, this.wandTip(actorId), [t.x, t.y - 22], t, opts);
    await body;
  }

  private facing(u: Unit): Facing {
    return u.side === 'player' ? 'right' : 'left';
  }

  private makeToken(u: Unit): Phaser.GameObjects.Container {
    const [cx, cy] = this.tileCenter(u.x, u.y);
    const friend = u.side === 'player';
    // Selection ring on the ground under the feet.
    const ring = this.add.ellipse(0, 26, 58, 20, 0x000000, 0.35).setStrokeStyle(3, hex(friend ? palette.gold : palette.failure));
    const c = this.add.container(cx, cy, [ring]).setDepth(2 + u.y);
    if (u.look) {
      const sprite = addCharacter(this, 0, 0, u.look, this.facing(u), 1.45 * (u.size ?? 1)).setOrigin(0.5, 0.78);
      c.add(sprite);
      c.setData('sprite', sprite);
      if (this.holdsWand(u)) {
        // A wand in the leading hand, tilted forward.
        const scale = 1.45 * (u.size ?? 1);
        const dir = this.facing(u) === 'right' ? 1 : -1;
        const wand = this.add.image(dir * 8 * scale, -7 * scale, 'fx-wand').setOrigin(0.5, 1).setScale(scale * 1.4).setAngle(dir * 55);
        c.add(wand);
        c.setData('wand', wand);
      }
      // Padfoot: shown while Sirius is in dog form.
      // A pale outline behind the black dog keeps him visible on dark ground.
      const dog = this.add
        .container(0, -10, [
          this.add.image(0, 0, 'icon-foe-wolf').setDisplaySize(76, 76).setTint(hex(palette.bone)).setAlpha(0.85),
          this.add.image(0, 0, 'icon-foe-wolf').setDisplaySize(68, 68).setTint(0x34323a),
        ])
        .setVisible(false);
      c.add(dog);
      c.setData('dog', dog);
    } else {
      c.add(this.add.image(0, 0, `icon-${u.icon ?? 'foe-hood'}`).setDisplaySize(52, 52).setTint(hex(friend ? palette.success : palette.failure)));
    }
    const barBg = this.add.rectangle(-30, 40, 60, 6, 0x000000, 0.7).setOrigin(0, 0.5);
    const bar = this.add.rectangle(-30, 40, 60, 6, hex(palette.success)).setOrigin(0, 0.5);
    const statuses = this.add.container(0, -50 * (u.size ?? 1));
    const pips = this.add.container(0, 50);
    c.setData('pips', pips);
    c.add(pips);
    c.add([barBg, bar, statuses]);
    c.setData('bar', bar).setData('ring', ring).setData('statuses', statuses);
    if (u.side === 'enemy') {
      c.on('pointerover', () => {
        this.hoverEnemy = u.id;
        if (!this.busy) this.refresh();
      });
      c.on('pointerout', () => {
        this.hoverEnemy = null;
        if (!this.busy) this.refresh();
      });
    }
    c.setSize(70, 70);
    this.tooltip.attach(c, () => {
      const now = this.state.units.find((v) => v.id === u.id)!;
      const st = (Object.keys(now.statuses) as (keyof Statuses)[]).filter((k) => now.statuses[k]);
      return {
        title: now.name,
        lines: [
          `${now.hp} / ${now.maxHp} · AC ${now.ac}`,
          ...st.map((k) => `${t(`status.${k}`)}${k === 'shield' ? ` ${now.statuses.shield}` : ` (${now.statuses[k]})`}`),
          ...(now.spells ?? []).map((s) => spellName(s, i18n.locale)),
        ],
      };
    });
    return c;
  }

  private updateToken(u: Unit): void {
    const c = this.tokens.get(u.id);
    if (!c) return;
    const bar = c.getData('bar') as Phaser.GameObjects.Rectangle;
    const ratio = u.hp / u.maxHp;
    bar.width = 60 * ratio;
    bar.fillColor = hex(ratio > 0.5 ? palette.success : ratio > 0.25 ? palette.gold : palette.failure);
    if (!alive(u) && c.alpha === 1) {
      // Fallen: fade out, and drop the hover card so it does not linger over the body.
      this.tweens.add({ targets: c, alpha: 0.15, scale: 0.8, duration: 300 });
      c.disableInteractive();
      this.tooltip.hide();
    }
    if (alive(u) && c.input && !c.input.enabled) c.setInteractive();
    if (alive(u) && !this.tweens.isTweening(c)) c.setAlpha(u.statuses.hidden ? 0.45 : 1).setScale(1);
    const sprite = c.getData('sprite') as Phaser.GameObjects.Sprite | undefined;
    const dog = c.getData('dog') as Phaser.GameObjects.Container | undefined;
    const wand = c.getData('wand') as Phaser.GameObjects.Image | undefined;
    // Sprites appear once their textures are built; only toggle them after that.
    if (sprite?.getData('lpcKey')) sprite.setVisible(!u.statuses.animagus);
    dog?.setVisible(!!u.statuses.animagus);
    wand?.setVisible(!u.statuses.disarmed && !u.statuses.animagus);
    const [cx, cy] = this.tileCenter(u.x, u.y);
    if (!this.tweens.isTweening(c)) c.setPosition(cx, cy);
    c.setDepth(2 + u.y);
    const ring = c.getData('ring') as Phaser.GameObjects.Ellipse;
    const active = u.id === this.state.activeId && !this.state.result;
    ring.setStrokeStyle(active ? 4 : 2, hex(active ? palette.goldBright : u.side === 'player' ? palette.gold : palette.failure));
    const pips = c.getData('pips') as Phaser.GameObjects.Container;
    pips.removeAll(true);
    for (let i = 0; i < (u.willpower ?? 0); i++) {
      const filled = i < u.wp;
      pips.add(this.add.rectangle((i - ((u.willpower ?? 1) - 1) / 2) * 11, 0, 7, 7, hex(filled ? palette.goldBright : palette.slate)).setAngle(45).setStrokeStyle(1, hex(palette.ink)));
    }
    const box = c.getData('statuses') as Phaser.GameObjects.Container;
    box.removeAll(true);
    const keys = (Object.keys(u.statuses) as (keyof Statuses)[]).filter((k) => u.statuses[k]);
    keys.forEach((k, i) => {
      box.add(this.add.image((i - (keys.length - 1) / 2) * 20, 0, `icon-${STATUS_ICON[k]}`).setDisplaySize(18, 18).setTint(hex(GOOD.includes(k) ? palette.success : palette.goldBright)));
    });
  }

  private player(): Unit | undefined {
    const u = currentUnit(this.state);
    return u.side === 'player' && !u.statuses.imperius ? u : undefined;
  }

  /** Whether the bar button for `a` can be used right now. */
  private usable(u: Unit, a: Action): boolean {
    if (a === 'strike') return !u.acted && !u.statuses.frightened;
    const def = spell(a);
    if ((u.cooldowns[a] ?? 0) > 0 || u.statuses.disarmed || u.statuses.silenced || u.statuses.animagus) return false;
    return spellCost(def) === 'bonus' ? !u.bonusUsed && !u.statuses.slowed : !u.acted && !u.statuses.frightened;
  }

  /** Bottom bar with the basic strike and every known spell for the active player unit. */
  private drawBar(u: Unit | undefined): void {
    this.bar.removeAll(true);
    this.economy.setText('');
    if (!u) return;
    const { height } = this.scale;
    const dot = (on: boolean) => (on ? '●' : '○');
    this.economy.setText(
      `${t('battle.action')} ${dot(!u.acted)}   ${t('battle.bonusAction')} ${dot(!u.bonusUsed)}   ${t('battle.moveLeft', { n: u.moveLeft })}`,
    );
    const actions: Action[] = ['strike', ...(u.spells ?? [])];
    // The hotbar shrinks as the spellbook grows so it always fits beside the
    // willpower button, the item bag and End turn.
    const { width } = this.scale;
    const items = Object.values(this.state.items).filter((n) => n > 0).length;
    const left = 40;
    const room = width - left - 220 - ((u.willpower ?? 0) > 0 ? 150 : 0) - items * 58;
    const slot = Math.max(40, Math.min(76, Math.floor(room / actions.length)));
    const r = Math.floor(slot * 0.42);
    const barEnd = left + actions.length * slot;
    actions.forEach((a, i) => {
      const x = left + i * slot + slot / 2;
      const y = height - 52;
      const isSpell = a !== 'strike';
      const cd = isSpell ? u.cooldowns[a] ?? 0 : 0;
      const usable = this.usable(u, a);
      const selected = this.action === a;
      const bg = this.add.circle(x, y, r, hex(selected ? palette.umber : palette.night), 0.95).setStrokeStyle(selected ? 3 : 2, hex(selected ? palette.goldBright : palette.gold));
      const strikeIcon = u.statuses.animagus ? 'foe-wolf' : u.statuses.disarmed ? 'hp' : 'spell-staff';
      const icon = this.add.image(x, y, `icon-${isSpell ? spell(a).icon : strikeIcon}`).setDisplaySize(r * 1.25, r * 1.25).setTint(hex(usable ? palette.bone : palette.muted));
      bg.setData('ui', true);
      this.bar.add([bg, icon]);
      if (isSpell && spellCost(spell(a)) === 'bonus') {
        // Small badge: this one uses the bonus action.
        this.bar.add(this.add.circle(x + r * 0.7, y - r * 0.7, 10, hex(palette.slate)).setStrokeStyle(1, hex(palette.goldBright)));
        this.bar.add(this.add.text(x + r * 0.7, y - r * 0.7, 'B', { fontFamily: fonts.display, fontSize: '13px', color: palette.goldBright }).setOrigin(0.5));
      }
      if (cd > 0) this.bar.add(this.add.text(x, y, String(cd), { fontFamily: fonts.display, fontSize: '26px', color: palette.goldBright, stroke: palette.ink, strokeThickness: 4 }).setOrigin(0.5));
      bg.setInteractive({ useHandCursor: usable });
      bg.on('pointerup', () => {
        if (!usable || this.busy) return;
        this.action = a;
        this.refresh();
      });
      this.tooltip.attach(bg, () => {
        if (!isSpell) {
          const name = u.statuses.animagus ? t('battle.bite') : u.statuses.disarmed ? t('battle.punch') : t('battle.strike');
          return { title: name, lines: [`${strikeDice(u)} · ${t('spell.meta', { range: strikeRange(u), cd: 0 })}`] };
        }
        const d = describeSpell(a);
        return cd > 0 ? { ...d, lines: [...d.lines, t('spell.cooling', { n: cd })] } : d;
      });
    });
    // Willpower: spend points to empower the next spell.
    if ((u.willpower ?? 0) > 0) {
      const x = barEnd + 75;
      const y = height - 52;
      this.empower = Math.min(this.empower, u.wp);
      const btn = new Button(this, x, y, t('battle.empower', { n: this.empower, max: u.wp }), () => {
        if (this.busy) return;
        this.empower = u.wp === 0 ? 0 : (this.empower + 1) % (u.wp + 1);
        this.refresh();
      }, { width: 130, height: 56, fontSize: 15, variant: this.empower > 0 ? 'primary' : 'ghost' });
      btn.setData('ui', true);
      this.bar.add(btn);
      this.tooltip.attach(btn, () => ({ title: t('battle.empowerTitle'), lines: [t('battle.empowerHint')] }));
    }
    this.drawItems(u, barEnd + ((u.willpower ?? 0) > 0 ? 175 : 35), height - 52);
  }

  /** The party's potions and powders: click one to use it as a bonus action. */
  private drawItems(u: Unit, x0: number, y: number): void {
    const owned = Object.entries(this.state.items).filter(([, n]) => n > 0);
    owned.forEach(([id, n], i) => {
      const x = x0 + i * 58;
      const usable = itemProblem(this.state, u.id, id) === null && !this.busy;
      const bg = this.add.rectangle(x, y, 50, 50, hex(palette.night), 0.95).setStrokeStyle(2, hex(usable ? palette.success : palette.slateLight));
      const icon = this.add.image(x, y, `icon-${item(id).icon}`).setDisplaySize(32, 32).setTint(hex(usable ? palette.bone : palette.muted));
      const count = this.add.text(x + 18, y + 16, String(n), { fontFamily: fonts.display, fontSize: '15px', color: palette.goldBright, stroke: palette.ink, strokeThickness: 3 }).setOrigin(0.5);
      bg.setData('ui', true).setInteractive({ useHandCursor: usable });
      bg.on('pointerup', () => {
        if (usable) void this.onUseItem(u.id, id);
      });
      this.tooltip.attach(bg, () => ({ title: itemName(id, i18n.locale), lines: [itemDesc(id, i18n.locale), t('battle.bonusCost')] }));
      this.bar.add([bg, icon, count]);
    });
  }

  private async onUseItem(userId: string, itemId: string): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const { state, outcome } = useItem(this.state, this.rng, userId, itemId);
    const user = this.unit(userId);
    const tok = this.tokens.get(userId)!;
    await castFx(this, item(itemId).enemiesWithin ? 'fumos' : 'episkey', [tok.x, tok.y - 22], [tok.x, tok.y - 22]);
    await this.pop(user, itemName(itemId, i18n.locale), palette.success, 18);
    for (const h of outcome.hits) await this.playHit(h, 0);
    if (outcome.willpower) await this.pop(user, `+${outcome.willpower} ${t('battle.empowerTitle')}`, palette.goldBright, 18);
    this.state = state;
    this.busy = false;
    this.refresh();
  }

  /** Damage (or healing) the selected action would do to `v` right now; area spells show the main target. */
  private previewOn(active: Unit, v: Unit): string {
    if (this.action === 'strike') return `−${strikeDamage(this.state, active.id, v.id).damage}`;
    const def = spell(this.action);
    if (def.target === 'self' || def.target === 'fallen') return '';
    const hits = previewHits(this.state, active.id, this.action, v.id, this.empower);
    const main = hits.find((h) => h.unitId === v.id) ?? hits[0]!;
    if (main.healed) return `+${main.healed}`;
    if (main.shield) return `+${main.shield}${hits.length > 1 ? ` ×${hits.length}` : ''}`;
    const text = main.damage ? `−${main.damage}${hits.length > 1 ? ` ×${hits.length}` : ''}` : '';
    return def.gamble ? `${text} 🎲`.trim() : text;
  }

  /** Every enemy shows what it will do next: an icon and the damage, with a line to its target. */
  /** Who acts next: the rest of this round, then the start of the next one. */
  private drawOrder(): void {
    this.order.removeAll(true);
    const all = turnOrder(this.state);
    const at = all.findIndex((u) => u.id === this.state.activeId);
    const queue = [...all.slice(Math.max(0, at)), ...all.slice(0, Math.max(0, at))].slice(0, 7);
    this.order.add(this.add.text(0, 0, t('battle.order'), { fontFamily: fonts.display, fontSize: '17px', color: palette.gold }));
    // Where the list runs into the next round, a small label marks it.
    const wrap = at > 0 ? all.length - at : -1;
    queue.forEach((u, i) => {
      if (i === wrap) {
        this.order.add(this.add.text(125, 30 + i * 30 + 11, t('battle.round', { n: this.state.round + 1 }), { fontFamily: fonts.body, fontSize: '12px', color: palette.muted }).setOrigin(0.5, 1));
      }
      const y = 30 + i * 30 + (wrap >= 0 && i >= wrap ? 12 : 0);
      const colour = u.side === 'player' ? palette.success : palette.failure;
      const box = this.add.rectangle(0, y, 250, 26, hex(palette.ink), i === 0 ? 0.9 : 0.6).setOrigin(0).setStrokeStyle(i === 0 ? 2 : 1, hex(i === 0 ? palette.goldBright : colour), 0.8);
      const n = this.add.text(8, y + 4, String(u.initiative), { fontFamily: fonts.display, fontSize: '15px', color: palette.goldBright });
      const name = this.add.text(40, y + 4, u.name, { fontFamily: fonts.body, fontSize: '15px', color: colour }).setCrop(0, 0, 204, 24);
      this.order.add([box, n, name]);
    });
  }

  private drawIntents(): void {
    const g = this.add.graphics();
    this.overlay.add(g);
    for (const plan of enemyIntents(this.state)) {
      const u = this.unit(plan.unitId);
      const a = plan.action;
      const [ux, uy] = this.tileCenter(u.x, u.y);
      const top = uy - 62 * (u.size ?? 1);
      if (!a) {
        this.overlay.add(this.add.image(ux, top, 'icon-map-steps').setDisplaySize(20, 20).setTint(hex(palette.muted)));
        continue;
      }
      const target = this.unit(a.targetId);
      const icon = a.kind === 'cast' ? spell(a.spellId!).icon : 'spell-staff';
      this.overlay.add(this.add.circle(ux - 14, top, 13, hex(palette.ink), 0.85).setStrokeStyle(1, hex(palette.failure)));
      this.overlay.add(this.add.image(ux - 14, top, `icon-${icon}`).setDisplaySize(18, 18).setTint(hex(palette.failure)));
      const label = a.healed ? `+${a.healed}` : `${a.damage}${a.gamble ? '?' : ''}`;
      this.overlay.add(this.add.text(ux + 4, top, label, { fontFamily: fonts.display, fontSize: '18px', color: a.healed ? palette.success : palette.critFailure, stroke: palette.ink, strokeThickness: 4 }).setOrigin(0, 0.5));
      if (target.side !== u.side) {
        // A red marker over whoever this enemy means to hit.
        const [tx, ty] = this.tileCenter(target.x, target.y);
        const mark = this.add.triangle(tx, ty - 70 * (target.size ?? 1), 0, 0, 14, 0, 7, 10, hex(palette.critFailure)).setStrokeStyle(1, hex(palette.ink));
        this.overlay.add(mark);
        this.tweens.add({ targets: mark, y: mark.y - 5, duration: 500, yoyo: true, repeat: -1 });
        if (this.hoverEnemy === u.id) {
          const from: [number, number] = plan.moveTo ? this.tileCenter(plan.moveTo[0], plan.moveTo[1]) : [ux, uy];
          g.lineStyle(2, hex(palette.critFailure), 0.6);
          const steps = 12;
          for (let i = 0; i < steps; i += 2) {
            g.lineBetween(from[0] + ((tx - from[0]) * i) / steps, from[1] + ((ty - from[1]) * i) / steps, from[0] + ((tx - from[0]) * (i + 1)) / steps, from[1] + ((ty - from[1]) * (i + 1)) / steps);
          }
          if (plan.moveTo) g.lineStyle(2, hex(palette.failure), 0.7).strokeRect(from[0] - TILE / 2 + 4, from[1] - TILE / 2 + 4, TILE - 8, TILE - 8);
        }
      }
    }
  }

  private validTargets(u: Unit): Unit[] {
    return this.state.units.filter((v) =>
      this.action === 'strike' ? canAttack(this.state, u.id, v.id) : castProblem(this.state, u.id, this.action, v.id) === null,
    );
  }

  /** Wands knocked out of hands, lying where they fell. */
  private drawWands(): void {
    this.tweens.killTweensOf(this.groundItems.list);
    this.groundItems.removeAll(true);
    for (const w of this.state.wands) {
      const [cx, cy] = this.tileCenter(w.x, w.y);
      const owner = this.unit(w.owner);
      this.groundItems.add(this.add.ellipse(cx, cy + 18, 40, 10, 0x000000, 0.45));
      // A soft ring so a dropped wand is easy to spot, in the owner's side colour.
      const ring = this.add.circle(cx, cy + 10, 22).setStrokeStyle(2, hex(owner.side === 'player' ? palette.gold : palette.failure), 0.8);
      this.groundItems.add(ring);
      this.tweens.add({ targets: ring, scale: 1.2, alpha: 0.3, duration: 800, yoyo: true, repeat: -1 });
      const img = this.add.image(cx, cy + 14, 'fx-wand').setScale(4).setAngle(80);
      this.groundItems.add(img);
      this.tweens.add({ targets: img, y: cy + 10, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
  }

  /** Redraw highlights, header and action bar; hand over to the AI when it is the enemy's turn. */
  private refresh(): void {
    for (const u of this.state.units) this.updateToken(u);
    this.highlight.clear();
    this.overlay.removeAll(true);
    this.drawWands();
    if (this.state.result) return this.showResult();

    const active = currentUnit(this.state);
    // A friend under the Imperius Curse is not yours to command this turn.
    const mine = active.side === 'player' && !active.statuses.imperius;
    const coming = this.state.reinforcements.find((r) => r.round > this.state.round);
    const warning = coming ? ` · ${t('battle.reinforce', { n: coming.round })}` : '';
    this.header.setText(`${t('battle.round', { n: this.state.round })} · ${t('battle.turn', { name: active.name })}${warning}`);
    this.drawOrder();
    this.endTurnBtn.setEnabled(mine && !this.busy);
    if (mine && !this.usable(active, this.action)) this.action = this.usable(active, 'strike') ? 'strike' : this.action;
    this.drawBar(mine ? active : undefined);
    if (mine && this.action !== 'strike') {
      const def = spell(this.action);
      this.hint.setText(
        def.target === 'self'
          ? t('battle.self', { name: active.name, spell: spellName(this.action, i18n.locale) })
          : t('battle.pickTarget', { spell: spellName(this.action, i18n.locale) }),
      );
    } else this.hint.setText(t('battle.hint'));

    if (!mine) {
      this.time.delayedCall(420, () => void this.runEnemy());
      return;
    }
    if (!this.busy && !canStillAct(this.state, active.id)) {
      // Nothing left to do: pass the turn after a beat.
      this.hint.setText(t('battle.turnDone'));
      this.time.delayedCall(500, () => void this.onEndTurn());
      return;
    }
    const g = this.highlight;
    for (const [x, y] of reachableTiles(this.state, active.id)) {
      g.fillStyle(hex(palette.gold), 0.12);
      g.fillRect(this.ox + x * TILE + 2, this.oy + y * TILE + 2, TILE - 4, TILE - 4);
      g.lineStyle(1, hex(palette.gold), 0.35);
      g.strokeRect(this.ox + x * TILE + 2, this.oy + y * TILE + 2, TILE - 4, TILE - 4);
    }
    for (const v of this.validTargets(active)) {
      const [cx, cy] = this.tileCenter(v.x, v.y);
      g.lineStyle(3, hex(v.side === active.side ? palette.success : palette.critFailure), 0.9);
      g.strokeCircle(cx, cy, 38);
      const preview = this.previewOn(active, v);
      if (preview) {
        this.overlay.add(
          this.add
            .text(cx, cy + 26, preview, { fontFamily: fonts.display, fontSize: '17px', color: v.side === active.side ? palette.success : palette.goldBright, stroke: palette.ink, strokeThickness: 4 })
            .setOrigin(0.5),
        );
      }
    }
    this.drawIntents();
  }

  private async onClick(p: Phaser.Input.Pointer): Promise<void> {
    if (this.busy || this.state.result) return;
    const active = this.player();
    if (!active) return;
    const x = Math.floor((p.x - this.ox) / TILE);
    const y = Math.floor((p.y - this.oy) / TILE);
    if (x < 0 || y < 0 || x >= this.state.width || y >= this.state.height) return;

    // Fallen allies can be targets too (Rennervate), so look among valid targets first.
    const target = this.validTargets(active).find((v) => v.x === x && v.y === y && (alive(v) || this.action !== 'strike'));
    if (target) {
      this.busy = true;
      if (this.action === 'strike') {
        const { state, outcome } = attack(this.state, this.rng, active.id, target.id);
        await this.playAttack(outcome);
        this.state = state;
      } else {
        const { state, outcome } = cast(this.state, this.rng, active.id, this.action, target.id, Math.min(this.empower, active.wp));
        await this.playCast(outcome, state);
        this.state = state;
        this.syncTokens();
      }
      this.action = 'strike';
      this.empower = 0;
      this.busy = false;
      this.refresh();
      return;
    }
    const occupied = this.state.units.some((u) => alive(u) && u.x === x && u.y === y);
    if (!occupied && reachableTiles(this.state, active.id).some(([rx, ry]) => rx === x && ry === y)) {
      this.busy = true;
      const path = pathTo(this.state, active.id, x, y);
      const hadWand = !active.statuses.disarmed;
      this.state = moveUnit(this.state, active.id, x, y);
      await this.walk(active.id, path);
      if (!hadWand && !this.unit(active.id).statuses.disarmed) await this.pop(this.unit(active.id), t('battle.wandBack'), palette.success, 20);
      this.busy = false;
      this.refresh();
    }
  }

  private async onEndTurn(): Promise<void> {
    if (this.busy || this.state.result || !this.player()) return;
    this.state = endTurn(this.state, this.rng);
    this.action = 'strike';
    this.busy = true;
    await this.playTurnLog();
    this.busy = false;
    this.refresh();
  }

  private async runEnemy(): Promise<void> {
    if (this.busy || this.state.result || this.player()) return;
    this.busy = true;
    const { state, events } = enemyTurn(this.state, this.rng);
    for (const e of events) await this.playEvent(e);
    this.state = state;
    this.syncTokens();
    await this.playTurnLog();
    this.busy = false;
    this.refresh();
  }

  /** Make tokens for anything new on the field (summoned snakes). */
  private syncTokens(): void {
    for (const u of this.state.units) if (!this.tokens.has(u.id)) this.tokens.set(u.id, this.makeToken(u));
  }

  private async playEvent(e: AiEvent): Promise<void> {
    // AI events are replayed one by one against a state that follows along.
    if (e.type === 'move') {
      await this.walk(e.unitId, pathTo(this.state, e.unitId, e.x, e.y));
      this.state = { ...this.state, units: this.state.units.map((u) => (u.id === e.unitId ? { ...u, x: e.x, y: e.y } : u)) };
    } else if (e.type === 'attack') await this.playAttack(e.outcome);
    else if (e.type === 'cast') await this.playCast(e.outcome);
  }

  /** Burns, bleeding, stun skips, returning wands, dancing feet and fading summons at the start of the new turn. */
  private async playTurnLog(): Promise<void> {
    // Reinforcements and a boss's summoned followers need tokens before anything plays.
    this.syncTokens();
    for (const ev of this.state.log) {
      const u = this.state.units.find((v) => v.id === ev.unitId)!;
      if (ev.type === 'dance') {
        for (const [x, y] of ev.path) await this.tweenTo(u.id, x, y, 160, 'Back.Out');
        await this.pop(u, t('status.dancing'), palette.goldBright, 20);
        continue;
      }
      this.updateToken(u);
      if (ev.type === 'arrive') {
        const tok = this.tokens.get(u.id)!;
        tok.setAlpha(0).setScale(0.4);
        this.tweens.add({ targets: tok, alpha: 1, scale: 1, duration: 350, ease: 'Back.Out' });
        this.cameras.main.flash(120, 40, 10, 10);
        await this.pop(u, t('battle.arrive'), palette.critFailure, 22);
        continue;
      }
      if (ev.type === 'phase') {
        this.cameras.main.shake(300, 0.008);
        await this.pop(u, t('battle.phase'), palette.critFailure, 30);
        for (const id of ev.summoned) {
          const tok = this.tokens.get(id);
          if (tok) this.tweens.add({ targets: tok.setAlpha(0), alpha: 1, duration: 350 });
        }
        continue;
      }
      if (ev.type === 'freed') {
        await this.pop(u, t('battle.freed'), palette.success, 20);
        continue;
      }
      if (ev.type === 'bump') {
        const other = this.state.units.find((v) => v.id === ev.otherId)!;
        this.updateToken(other);
        void this.pop(other, t('status.prone'), palette.goldBright, 20);
        await this.pop(u, t('status.prone'), palette.goldBright, 20);
        continue;
      }
      if (ev.type === 'stunned') await this.pop(u, t('status.stunned'), palette.goldBright);
      else if (ev.type === 'wandBack') await this.pop(u, t('battle.wandBack'), palette.success, 20);
      else if (ev.type === 'vanish') await this.pop(u, t('battle.vanish'), palette.muted, 20);
      else if (ev.type === 'hazard') await this.pop(u, `−${ev.damage} · ${t('battle.darkMark')}`, palette.critFailure, 22);
      else await this.pop(u, `−${ev.damage}${ev.type === 'aura' ? ` · ${t('battle.despair')}` : ''}`, palette.critFailure);
    }
  }

  /** Walk tile by tile along `path`, playing the walk cycle and turning to face each step. */
  private async walk(id: string, path: [number, number][]): Promise<void> {
    const token = this.tokens.get(id);
    const sprite = token?.getData('sprite') as Phaser.GameObjects.Sprite | undefined;
    const key = sprite?.getData('lpcKey') as string | undefined;
    const u = this.unit(id);
    let [px, py] = [u.x, u.y];
    for (const [x, y] of path) {
      const facing: Facing = x > px ? 'right' : x < px ? 'left' : y > py ? 'down' : 'up';
      if (sprite && key) sprite.play(`${key}-walk-${facing}`, true);
      await this.tweenTo(id, x, y, 190, 'Linear');
      [px, py] = [x, y];
    }
    if (sprite && key) sprite.play(`${key}-idle-${this.facing(u)}`);
  }

  private tweenTo(id: string, x: number, y: number, duration = 260, ease = 'Sine.InOut'): Promise<void> {
    const [cx, cy] = this.tileCenter(x, y);
    return new Promise((resolve) =>
      this.tweens.add({ targets: this.tokens.get(id), x: cx, y: cy, duration, ease, onComplete: () => resolve() }),
    );
  }

  private pop(u: Unit, text: string, color: string, size = 28): Promise<void> {
    const [cx, cy] = this.tileCenter(u.x, u.y);
    const label = this.add
      .text(cx, cy - (size < 28 ? 60 : 30), text, { fontFamily: fonts.display, fontSize: `${size}px`, color, stroke: palette.ink, strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(10);
    return new Promise((resolve) =>
      this.tweens.add({ targets: label, y: cy - 80, alpha: 0, duration: 800, onComplete: () => (label.destroy(), resolve()) }),
    );
  }

  private unit(id: string): Unit {
    return this.state.units.find((u) => u.id === id)!;
  }

  /** Verdicts are coloured from the player's point of view: green is good for you. */
  private verdictColor(landed: boolean, actor: Unit): string {
    return landed === (actor.side === 'player') ? palette.success : palette.failure;
  }

  /** Wand flick for the actor; hurt flinch for the target if it took damage. */
  private animateCast(actorId: string): Promise<void> {
    const sprite = this.tokens.get(actorId)?.getData('sprite') as Phaser.GameObjects.Sprite | undefined;
    return sprite ? playCast(sprite, this.facing(this.unit(actorId))) : Promise.resolve();
  }

  private flinch(targetId: string): void {
    const sprite = this.tokens.get(targetId)?.getData('sprite') as Phaser.GameObjects.Sprite | undefined;
    const key = sprite?.getData('lpcKey') as string | undefined;
    if (!sprite || !key) return;
    const target = this.unit(targetId);
    if (!alive(target)) {
      sprite.play(`${key}-hurt`);
      return;
    }
    this.tweens.add({ targets: sprite, x: target.side === 'player' ? -6 : 6, duration: 70, yoyo: true, repeat: 1 });
  }

  /** Short gold tags for whatever made a hit stronger or weaker. */
  private async popBonuses(u: Unit, bonuses: Bonus[]): Promise<void> {
    for (const b of bonuses) await this.pop(u, t(`bonus.${b}`), b === 'resisted' ? palette.muted : palette.goldBright, 18);
  }

  private async playAttack(o: AttackOutcome): Promise<void> {
    const attacker = this.unit(o.attackerId);
    if (o.fumbled) {
      this.swingWand(o.attackerId);
      await this.pop(attacker, t('bonus.fumbled'), palette.muted);
      await this.playStray(o.stray);
      return;
    }
    const fx = attacker.statuses.animagus ? 'bite' : o.punch ? 'punch' : 'strike';
    await this.castVisual(o.attackerId, o.targetId, fx);
    const target = this.unit(o.targetId);
    this.updateToken({ ...target, hp: Math.max(0, target.hp - o.damage) });
    this.flinch(o.targetId);
    void this.popBonuses(target, o.bonuses);
    await this.pop(target, `−${o.damage}`, palette.critFailure);
  }

  /** Dice, the spell's own visual, then what happened to everyone it reached. */
  private async playCast(o: CastOutcome, after?: BattleState): Promise<void> {
    const c = this.unit(o.casterId);
    const aimed = this.unit(o.targetId);
    const name = spellName(o.spellId, i18n.locale);
    const def = spell(o.spellId);
    // A reflected spell lands on the caster.
    const centre = o.reflected ? c : aimed;
    if (o.fumbled) {
      // Confused: a wave of the wand, a puff of smoke, nothing else.
      this.swingWand(o.casterId);
      await this.pop(c, t('bonus.fumbled'), palette.muted);
      await this.playStray(o.stray);
      return;
    }
    if (o.check && def.kind !== 'save') {
      const verdict = o.landed ? (o.check.outcome === 'critical_success' ? t('battle.critHit') : t('battle.hit')) : t('battle.miss');
      await showDiceRoll(this, t('battle.castTitle', { caster: c.name, spell: name }), o.check, c.spellAttack ?? 0, verdict, 'ac', this.verdictColor(o.landed, c));
    } else if (o.check) {
      const mod = centre.saves?.[def.save!] ?? 0;
      await showDiceRoll(this, t('battle.saveTitle', { target: centre.name, spell: name }), o.check, mod, o.landed ? t('battle.landed') : t('battle.resisted'), 'dc', this.verdictColor(o.landed, c));
    }
    if (def.target === 'self') {
      this.animateCast(o.casterId);
      this.swingWand(o.casterId);
      const tok = this.tokens.get(o.casterId)!;
      await castFx(this, o.spellId, [tok.x, tok.y - 22], [tok.x, tok.y - 22]);
    } else {
      await this.castVisual(o.casterId, o.targetId, o.spellId, { radius: typeof def.area === 'number' ? def.area : undefined });
    }
    if (o.reflected) {
      await this.pop(aimed, t('bonus.reflected'), palette.goldBright, 22);
      const [ax, ay] = this.tileCenter(aimed.x, aimed.y);
      const tok = this.tokens.get(c.id)!;
      await castFx(this, o.spellId, [ax, ay - 22], [tok.x, tok.y - 22], tok);
    }
    if (!o.landed) {
      await this.pop(centre, t('battle.resisted'), palette.muted);
      if (o.stray) await this.pop(c, t('battle.ricochet'), palette.critFailure, 20);
      await this.playStray(o.stray);
      return;
    }
    await Promise.all(o.hits.map((h, i) => this.playHit(h, i * 90)));
    if (o.summoned && after) {
      const snake = after.units.find((u) => u.id === o.summoned)!;
      this.state = { ...this.state, units: [...this.state.units.filter((u) => u.id !== snake.id), snake] };
      this.tokens.set(snake.id, this.makeToken(snake));
      await this.pop(snake, t('battle.summoned'), palette.success, 20);
    }
  }

  /** A fumble or a ricochet that struck someone else. */
  private async playStray(stray?: { unitId: string; damage: number }): Promise<void> {
    if (!stray) return;
    const v = this.unit(stray.unitId);
    this.updateToken({ ...v, hp: Math.max(0, v.hp - stray.damage) });
    this.flinch(v.id);
    await this.pop(v, `−${stray.damage}`, palette.critFailure);
  }

  /** One unit reached by a spell: knockback, flying wand, numbers and conditions. */
  private async playHit(h: Hit, delay: number): Promise<void> {
    if (delay) await new Promise((r) => this.time.delayedCall(delay, r));
    const u = this.unit(h.unitId);
    if (h.wandTo) {
      const tok = this.tokens.get(u.id)!;
      void wandFlight(this, [tok.x, tok.y], this.tileCenter(h.wandTo[0], h.wandTo[1]));
      void this.pop(u, t('battle.wandFlies'), palette.goldBright, 20);
      const wand = tok.getData('wand') as Phaser.GameObjects.Image | undefined;
      wand?.setVisible(false);
    }
    if (h.movedTo) {
      await this.tweenTo(u.id, h.movedTo[0], h.movedTo[1], 220, 'Cubic.Out');
      this.state = { ...this.state, units: this.state.units.map((v) => (v.id === u.id ? { ...v, x: h.movedTo![0], y: h.movedTo![1] } : v)) };
    }
    if (h.collidedWith) {
      const other = this.unit(h.collidedWith);
      this.flinch(h.collidedWith);
      void this.pop(other, t('bonus.collision'), palette.critFailure, 20);
    }
    if (h.shattered) {
      // Reducto: the rock is gone.
      const key = `${h.shattered[0]},${h.shattered[1]}`;
      for (const o of this.rocks.get(key) ?? []) this.tweens.add({ targets: o, alpha: 0, scale: 1.4, duration: 260, onComplete: () => o.destroy() });
      this.rocks.delete(key);
      this.cameras.main.shake(160, 0.006);
    }
    for (const th of h.thrown ?? []) {
      void this.tweenTo(th.unitId, th.to[0], th.to[1], 220, 'Cubic.Out');
      this.state = { ...this.state, units: this.state.units.map((v) => (v.id === th.unitId ? { ...v, x: th.to[0], y: th.to[1] } : v)) };
    }
    for (const id of h.splashed ?? []) {
      this.flinch(id);
      void this.pop(this.unit(id), '−1', palette.critFailure, 20);
    }
    const hp = h.revived ? h.healed : Math.max(0, Math.min(u.maxHp, u.hp - h.damage + h.healed));
    this.updateToken({ ...u, hp, statuses: { ...u.statuses, ...Object.fromEntries(h.statuses.map((k) => [k, 1])) } });
    if (h.revived) {
      const tok = this.tokens.get(u.id)!;
      this.tweens.add({ targets: tok, alpha: 1, scale: 1, duration: 300 });
      await this.pop(u, t('battle.revived'), palette.success);
      return;
    }
    if (h.damage) {
      this.flinch(h.unitId);
      void this.popBonuses(u, h.bonuses);
      await this.pop(u, `−${h.damage}`, palette.critFailure);
    } else if (h.bonuses.includes('steadfast')) {
      await this.pop(u, t('bonus.steadfast'), palette.muted, 20);
    }
    if (h.healed) await this.pop(u, `+${h.healed}`, palette.success);
    if (h.shield) await this.pop(u, `+${h.shield}`, palette.success);
    for (const st of h.statuses) if (st !== 'disarmed') await this.pop(u, t(`status.${st}`), palette.goldBright, 20);
  }

  private showResult(): void {
    if (this.finished) return;
    this.finished = true;
    const won = this.state.result === 'won';
    const hp = Object.fromEntries(this.state.units.filter((u) => u.side === 'player').map((u) => [u.id, u.hp]));
    const rngState = this.rng.getState();
    this.endTurnBtn.setEnabled(false);
    this.drawBar(undefined);
    this.header.setText(t(won ? 'battle.victory' : 'battle.defeat'));
    this.hint.setText(t(won ? 'battle.victoryHint' : 'battle.defeatHint'));
    const { width, height } = this.scale;
    new Button(this, width / 2, height - 52, t('battle.continue'), () => {
      if (this.fromEvent) {
        const done: BattleDone = { result: won ? 'won' : 'lost', hp, rngState, items: this.state.items, dishonour: this.state.dishonour ?? 0 };
        this.game.events.emit(BATTLE_DONE, done);
      } else {
        advance(this, finishBattle({ ...getState(), rngState }, won ? 'won' : 'lost', hp, this.state.items, this.state.dishonour ?? 0));
      }
    }, { width: 260 }).setDepth(20);
  }
}
