import Phaser from 'phaser';
import { enemyTurn, type AiEvent } from '../combat/ai';
import {
  alive,
  attack,
  canAttack,
  cast,
  castProblem,
  currentUnit,
  endTurn,
  moveUnit,
  reachableTiles,
  unitAt,
  type AttackOutcome,
  type BattleState,
  type CastOutcome,
  type Statuses,
  type Unit,
} from '../combat/battle';
import { ENCOUNTERS, buildBattle } from '../combat/encounters';
import { spell, spellName } from '../content/spells';
import { Rng } from '../core/rng';
import type { GameState } from '../core/state';
import { advance, getState } from '../game/session';
import { i18n, t } from '../i18n';
import { finishBattle } from '../run/flow';
import { addCharacter, playCast, type Facing } from '../ui/lpc/composer';
import { paintingBackdrop } from '../ui/Backdrop';
import { describeSpell } from '../ui/describe';
import { Button } from '../ui/kit/Button';
import { showDiceRoll } from '../ui/kit/DicePanel';
import { drawPanel } from '../ui/kit/Panel';
import { Tooltip } from '../ui/kit/Tooltip';
import { fonts, hex, palette } from '../ui/theme';
import { BATTLE_DONE, type BattleDone } from './EventScene';

const TILE = 80;
const STATUS_ICON: Record<keyof Statuses, string> = {
  stunned: 'spell-stun',
  disarmed: 'spell-swirl',
  slowed: 'spell-feather',
  burning: 'spell-fire',
  shield: 'spell-shield',
};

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
  private hint!: Phaser.GameObjects.Text;
  private bar!: Phaser.GameObjects.Container;
  private endTurnBtn!: Button;
  private tooltip!: Tooltip;
  private action: Action = 'strike';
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
    this.busy = false;
    this.finished = false;
    this.action = 'strike';

    const { width, height } = this.scale;
    paintingBackdrop(this, def.tier === 'boss' ? 'boss' : 'battle', 0.5);
    this.tooltip = new Tooltip(this);
    this.ox = Math.round((width - def.width * TILE) / 2);
    this.oy = 100;

    const frame = this.add.graphics();
    drawPanel(frame, this.ox - 12, this.oy - 12, def.width * TILE + 24, def.height * TILE + 24, { alpha: 0.55 });
    const grid = this.add.graphics();
    for (let y = 0; y < def.height; y++) {
      for (let x = 0; x < def.width; x++) {
        const blocked = this.state.blocked.some(([bx, by]) => bx === x && by === y);
        grid.fillStyle(hex(blocked ? palette.umber : (x + y) % 2 ? palette.slate : palette.night), blocked ? 0.9 : 0.45);
        grid.fillRect(this.ox + x * TILE + 1, this.oy + y * TILE + 1, TILE - 2, TILE - 2);
      }
    }
    this.highlight = this.add.graphics();

    this.header = this.add.text(this.ox, 24, '', { fontFamily: fonts.display, fontSize: '24px', color: palette.bone });
    this.hint = this.add.text(this.ox, 58, t('battle.hint'), { fontFamily: fonts.body, fontSize: '17px', color: palette.parchment });
    this.endTurnBtn = new Button(this, width - 110, height - 52, t('battle.endTurn'), () => this.onEndTurn(), { width: 180, fontSize: 18 });
    this.bar = this.add.container(0, 0);

    for (const u of this.state.units) this.tokens.set(u.id, this.makeToken(u));
    this.input.on('pointerup', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.some((o) => o.getData('ui'))) return;
      void this.onClick(p);
    });
    this.refresh();
  }

  private tileCenter(x: number, y: number): [number, number] {
    return [this.ox + x * TILE + TILE / 2, this.oy + y * TILE + TILE / 2];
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
    } else {
      c.add(this.add.image(0, 0, `icon-${u.icon ?? 'foe-hood'}`).setDisplaySize(52, 52).setTint(hex(palette.failure)));
    }
    const barBg = this.add.rectangle(-30, 40, 60, 6, 0x000000, 0.7).setOrigin(0, 0.5);
    const bar = this.add.rectangle(-30, 40, 60, 6, hex(palette.success)).setOrigin(0, 0.5);
    const statuses = this.add.container(0, -50 * (u.size ?? 1));
    c.add([barBg, bar, statuses]);
    c.setData('bar', bar).setData('ring', ring).setData('statuses', statuses);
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
    if (!alive(u) && c.alpha === 1) this.tweens.add({ targets: c, alpha: 0.15, scale: 0.8, duration: 300 });
    const [cx, cy] = this.tileCenter(u.x, u.y);
    if (!this.tweens.isTweening(c)) c.setPosition(cx, cy);
    c.setDepth(2 + u.y);
    const ring = c.getData('ring') as Phaser.GameObjects.Ellipse;
    const active = u.id === this.state.activeId && !this.state.result;
    ring.setStrokeStyle(active ? 4 : 2, hex(active ? palette.goldBright : u.side === 'player' ? palette.gold : palette.failure));
    const box = c.getData('statuses') as Phaser.GameObjects.Container;
    box.removeAll(true);
    const keys = (Object.keys(u.statuses) as (keyof Statuses)[]).filter((k) => u.statuses[k]);
    keys.forEach((k, i) => {
      box.add(this.add.image((i - (keys.length - 1) / 2) * 20, 0, `icon-${STATUS_ICON[k]}`).setDisplaySize(18, 18).setTint(hex(k === 'shield' ? palette.success : palette.goldBright)));
    });
  }

  private player(): Unit | undefined {
    const u = currentUnit(this.state);
    return u.side === 'player' ? u : undefined;
  }

  /** Bottom bar with the basic strike and every known spell for the active player unit. */
  private drawBar(u: Unit | undefined): void {
    this.bar.removeAll(true);
    if (!u) return;
    const { height } = this.scale;
    const actions: Action[] = ['strike', ...(u.spells ?? [])];
    actions.forEach((a, i) => {
      const x = this.ox + i * 76 + 32;
      const y = height - 52;
      const isSpell = a !== 'strike';
      const cd = isSpell ? u.cooldowns[a] ?? 0 : 0;
      const usable = !u.statuses.disarmed && cd === 0;
      const selected = this.action === a;
      const bg = this.add.circle(x, y, 32, hex(selected ? palette.umber : palette.night), 0.95).setStrokeStyle(selected ? 3 : 2, hex(selected ? palette.goldBright : palette.gold));
      const icon = this.add.image(x, y, `icon-${isSpell ? spell(a).icon : 'spell-staff'}`).setDisplaySize(40, 40).setTint(hex(usable ? palette.bone : palette.muted));
      bg.setData('ui', true);
      this.bar.add([bg, icon]);
      if (cd > 0) this.bar.add(this.add.text(x, y, String(cd), { fontFamily: fonts.display, fontSize: '26px', color: palette.goldBright, stroke: palette.ink, strokeThickness: 4 }).setOrigin(0.5));
      bg.setInteractive({ useHandCursor: usable });
      bg.on('pointerup', () => {
        if (!usable || this.busy) return;
        this.action = a;
        this.refresh();
      });
      this.tooltip.attach(bg, () => {
        if (!isSpell) return { title: t('battle.strike'), lines: [`${u.damage} · ${t('spell.meta', { range: u.range, cd: 0 })}`] };
        const d = describeSpell(a);
        return cd > 0 ? { ...d, lines: [...d.lines, t('spell.cooling', { n: cd })] } : d;
      });
    });
  }

  private validTargets(u: Unit): Unit[] {
    return this.state.units.filter((v) =>
      this.action === 'strike' ? canAttack(this.state, u.id, v.id) : castProblem(this.state, u.id, this.action, v.id) === null,
    );
  }

  /** Redraw highlights, header and action bar; hand over to the AI when it is the enemy's turn. */
  private refresh(): void {
    for (const u of this.state.units) this.updateToken(u);
    this.highlight.clear();
    if (this.state.result) return this.showResult();

    const active = currentUnit(this.state);
    const mine = active.side === 'player';
    this.header.setText(`${t('battle.round', { n: this.state.round })} · ${t('battle.turn', { name: active.name })}`);
    this.endTurnBtn.setEnabled(mine && !this.busy);
    if (mine && this.action !== 'strike' && (active.cooldowns[this.action] ?? 0) > 0) this.action = 'strike';
    this.drawBar(mine ? active : undefined);
    if (mine && this.action !== 'strike') this.hint.setText(t('battle.pickTarget', { spell: spellName(this.action, i18n.locale) }));
    else this.hint.setText(t('battle.hint'));

    if (!mine) {
      this.time.delayedCall(420, () => void this.runEnemy());
      return;
    }
    const g = this.highlight;
    for (const [x, y] of reachableTiles(this.state, active.id)) {
      g.fillStyle(hex(palette.gold), 0.16);
      g.fillRect(this.ox + x * TILE + 4, this.oy + y * TILE + 4, TILE - 8, TILE - 8);
    }
    for (const v of this.validTargets(active)) {
      const [cx, cy] = this.tileCenter(v.x, v.y);
      g.lineStyle(3, hex(v.side === active.side ? palette.success : palette.critFailure), 0.9);
      g.strokeCircle(cx, cy, 38);
    }
  }

  private async onClick(p: Phaser.Input.Pointer): Promise<void> {
    if (this.busy || this.state.result) return;
    const active = this.player();
    if (!active) return;
    const x = Math.floor((p.x - this.ox) / TILE);
    const y = Math.floor((p.y - this.oy) / TILE);
    if (x < 0 || y < 0 || x >= this.state.width || y >= this.state.height) return;

    const target = unitAt(this.state, x, y);
    if (target && this.validTargets(active).some((v) => v.id === target.id)) {
      this.busy = true;
      if (this.action === 'strike') {
        const { state, outcome } = attack(this.state, this.rng, active.id, target.id);
        await this.playAttack(outcome);
        this.state = state;
      } else {
        const { state, outcome } = cast(this.state, this.rng, active.id, this.action, target.id);
        await this.playCast(outcome);
        this.state = state;
      }
      this.action = 'strike';
      await this.playTurnLog();
      this.busy = false;
      this.refresh();
      return;
    }
    if (!target && reachableTiles(this.state, active.id).some(([rx, ry]) => rx === x && ry === y)) {
      this.busy = true;
      this.state = moveUnit(this.state, active.id, x, y);
      await this.tweenTo(active.id, x, y);
      this.busy = false;
      this.refresh();
    }
  }

  private async onEndTurn(): Promise<void> {
    if (this.busy || this.state.result || !this.player()) return;
    this.state = endTurn(this.state);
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
    await this.playTurnLog();
    this.busy = false;
    this.refresh();
  }

  private async playEvent(e: AiEvent): Promise<void> {
    if (e.type === 'move') await this.tweenTo(e.unitId, e.x, e.y);
    else if (e.type === 'attack') await this.playAttack(e.outcome);
    else if (e.type === 'cast') await this.playCast(e.outcome);
  }

  /** Burns and stun skips that happened at the start of the new turn. */
  private async playTurnLog(): Promise<void> {
    for (const ev of this.state.log) {
      const u = this.state.units.find((v) => v.id === ev.unitId)!;
      this.updateToken(u);
      await this.pop(u, ev.type === 'burn' ? `−${ev.damage}` : t('status.stunned'), ev.type === 'burn' ? palette.critFailure : palette.goldBright);
    }
  }

  private tweenTo(id: string, x: number, y: number): Promise<void> {
    const [cx, cy] = this.tileCenter(x, y);
    return new Promise((resolve) =>
      this.tweens.add({ targets: this.tokens.get(id), x: cx, y: cy, duration: 260, ease: 'Sine.InOut', onComplete: () => resolve() }),
    );
  }

  private pop(u: Unit, text: string, color: string): Promise<void> {
    const [cx, cy] = this.tileCenter(u.x, u.y);
    const label = this.add
      .text(cx, cy - 30, text, { fontFamily: fonts.display, fontSize: '28px', color, stroke: palette.ink, strokeThickness: 5 })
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

  private async playAttack(o: AttackOutcome): Promise<void> {
    const a = this.unit(o.attackerId);
    await this.animateCast(o.attackerId);
    const target = this.unit(o.targetId);
    const verdict = o.critical ? t('battle.critHit') : o.hit ? t('battle.hit') : t('battle.miss');
    await showDiceRoll(this, t('battle.attackTitle', { attacker: a.name, target: target.name }), o.check, a.attackBonus + (target.mods?.enemyAttack ?? 0), verdict, 'ac', this.verdictColor(o.hit, a));
    this.updateToken({ ...target, hp: Math.max(0, target.hp - o.damage) });
    if (o.hit) this.flinch(o.targetId);
    await this.pop(target, o.hit ? `−${o.damage}` : t('battle.miss'), o.hit ? palette.critFailure : palette.muted);
  }

  private async playCast(o: CastOutcome): Promise<void> {
    const c = this.unit(o.casterId);
    const target = this.unit(o.targetId);
    const name = spellName(o.spellId, i18n.locale);
    const def = spell(o.spellId);
    await this.animateCast(o.casterId);
    if (o.check && def.kind === 'attack') {
      const verdict = o.landed ? (o.check.outcome === 'critical_success' ? t('battle.critHit') : t('battle.hit')) : t('battle.miss');
      await showDiceRoll(this, t('battle.castTitle', { caster: c.name, spell: name }), o.check, (c.spellAttack ?? 0) + (target.mods?.enemyAttack ?? 0), verdict, 'ac', this.verdictColor(o.landed, c));
    } else if (o.check) {
      const mod = target.saves?.[def.save!] ?? 0;
      await showDiceRoll(this, t('battle.saveTitle', { target: target.name, spell: name }), o.check, mod, o.landed ? t('battle.landed') : t('battle.resisted'), 'dc', this.verdictColor(o.landed, c));
    }
    if (o.pushedTo) await this.tweenTo(o.targetId, o.pushedTo[0], o.pushedTo[1]);
    const after = { ...target, hp: Math.max(0, Math.min(target.maxHp, target.hp - o.damage + o.healed)) };
    this.updateToken(after);
    if (o.damage) {
      this.flinch(o.targetId);
      await this.pop(target, `−${o.damage}${o.weak ? ` · ${t('battle.weak')}` : ''}`, palette.critFailure);
    }
    if (o.healed) await this.pop(target, `+${o.healed}`, palette.success);
    if (o.shield) await this.pop(target, `+${o.shield}`, palette.success);
    if (o.status && !o.damage) await this.pop(target, t(`status.${o.status}`), palette.goldBright);
    if (!o.landed && !o.damage && def.kind !== 'heal' && def.kind !== 'ward') await this.pop(target, t('battle.resisted'), palette.muted);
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
        const done: BattleDone = { result: won ? 'won' : 'lost', hp, rngState };
        this.game.events.emit(BATTLE_DONE, done);
      } else {
        advance(this, finishBattle({ ...getState(), rngState }, won ? 'won' : 'lost', hp));
      }
    }, { width: 260 }).setDepth(20);
  }
}
