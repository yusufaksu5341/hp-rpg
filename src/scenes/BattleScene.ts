import Phaser from 'phaser';
import { enemyTurn, type AiEvent } from '../combat/ai';
import {
  alive,
  attack,
  canAttack,
  currentUnit,
  endTurn,
  moveUnit,
  reachableTiles,
  unitAt,
  type AttackOutcome,
  type BattleState,
  type Unit,
} from '../combat/battle';
import { ENCOUNTERS, buildBattle } from '../combat/encounters';
import { RACES } from '../content/races';
import { Rng } from '../core/rng';
import { getState, setState } from '../game/session';
import { i18n, t } from '../i18n';
import { drawBackdrop } from '../ui/Backdrop';
import { Button } from '../ui/kit/Button';
import { showDiceRoll } from '../ui/kit/DicePanel';
import { drawPanel } from '../ui/kit/Panel';
import { fonts, hex, palette } from '../ui/theme';
import { BATTLE_DONE } from './StoryScene';

const TILE = 88;

/** Draws the grid battle and drives turns; all rules come from src/combat. */
export class BattleScene extends Phaser.Scene {
  private state!: BattleState;
  private rng!: Rng;
  private ox = 0;
  private oy = 0;
  private gridLayer!: Phaser.GameObjects.Graphics;
  private highlight!: Phaser.GameObjects.Graphics;
  private tokens = new Map<string, Phaser.GameObjects.Container>();
  private header!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private endTurnBtn!: Button;
  private busy = false;

  constructor() {
    super('Battle');
  }

  create(data: { encounterId: string }): void {
    const game = getState();
    const def = ENCOUNTERS[data.encounterId];
    if (!def) throw new Error(`Unknown encounter ${data.encounterId}`);
    this.state = buildBattle(def, game.player, RACES[game.player.race], i18n.locale);
    this.rng = Rng.fromState(game.rngState);
    this.tokens.clear();
    this.busy = false;

    const { width } = this.scale;
    drawBackdrop(this, 'road');
    this.ox = Math.round((width - def.width * TILE) / 2);
    this.oy = 96;

    const frame = this.add.graphics();
    drawPanel(frame, this.ox - 14, this.oy - 14, def.width * TILE + 28, def.height * TILE + 28, { alpha: 0.6 });
    this.gridLayer = this.add.graphics();
    this.highlight = this.add.graphics();
    this.drawGrid();

    this.header = this.add.text(this.ox, 28, '', { fontFamily: fonts.display, fontSize: '26px', color: palette.bone });
    this.hint = this.add.text(this.ox, 62, t('battle.hint'), { fontFamily: fonts.body, fontSize: '18px', color: palette.muted });
    this.endTurnBtn = new Button(this, this.ox + def.width * TILE - 80, 46, t('battle.endTurn'), () => this.onEndTurn(), {
      width: 160,
      fontSize: 18,
    });

    for (const u of this.state.units) this.tokens.set(u.id, this.makeToken(u));

    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onClick(p));
    this.refresh();
  }

  private tileCenter(x: number, y: number): [number, number] {
    return [this.ox + x * TILE + TILE / 2, this.oy + y * TILE + TILE / 2];
  }

  private drawGrid(): void {
    const g = this.gridLayer.clear();
    const s = this.state;
    for (let y = 0; y < s.height; y++) {
      for (let x = 0; x < s.width; x++) {
        const blocked = s.blocked.some(([bx, by]) => bx === x && by === y);
        g.fillStyle(hex(blocked ? palette.umber : (x + y) % 2 ? palette.slate : palette.night), blocked ? 0.95 : 0.55);
        g.fillRect(this.ox + x * TILE + 1, this.oy + y * TILE + 1, TILE - 2, TILE - 2);
        if (blocked) {
          g.fillStyle(0x000000, 0.25);
          g.fillTriangle(
            this.ox + x * TILE + 14, this.oy + (y + 1) * TILE - 14,
            this.ox + x * TILE + TILE / 2, this.oy + y * TILE + 18,
            this.ox + (x + 1) * TILE - 14, this.oy + (y + 1) * TILE - 14,
          );
        }
      }
    }
  }

  private makeToken(u: Unit): Phaser.GameObjects.Container {
    const [cx, cy] = this.tileCenter(u.x, u.y);
    const color = u.side === 'player' ? palette.slateLight : palette.blood;
    const ring = this.add.circle(0, 0, 32, hex(color)).setStrokeStyle(3, hex(u.side === 'player' ? palette.gold : palette.failure));
    const initials = this.add
      .text(0, -2, u.name.split(' ').map((w) => w[0]).join('').slice(0, 2), {
        fontFamily: fonts.display,
        fontSize: '22px',
        color: palette.bone,
      })
      .setOrigin(0.5);
    const barBg = this.add.rectangle(-30, 40, 60, 6, 0x000000, 0.7).setOrigin(0, 0.5);
    const bar = this.add.rectangle(-30, 40, 60, 6, hex(palette.success)).setOrigin(0, 0.5);
    const c = this.add.container(cx, cy, [ring, initials, barBg, bar]).setDepth(2);
    c.setData('bar', bar);
    c.setData('ring', ring);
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
      this.tweens.add({ targets: c, alpha: 0.18, scale: 0.8, duration: 300 });
    }
    const ring = c.getData('ring') as Phaser.GameObjects.Arc;
    ring.setStrokeStyle(u.id === this.state.activeId && !this.state.result ? 5 : 3, hex(
      u.id === this.state.activeId ? palette.goldBright : u.side === 'player' ? palette.gold : palette.failure,
    ));
  }

  /** Redraw highlights and header for the current state, and hand over to the AI if needed. */
  private refresh(): void {
    for (const u of this.state.units) this.updateToken(u);
    this.highlight.clear();
    if (this.state.result) return this.showResult();

    const active = currentUnit(this.state);
    const mine = active.side === 'player';
    this.header.setText(`${t('battle.round', { n: this.state.round })} · ${t('battle.turn', { name: active.name })}`);
    this.endTurnBtn.setEnabled(mine && !this.busy);

    if (!mine) {
      this.time.delayedCall(450, () => void this.runEnemy());
      return;
    }
    const g = this.highlight;
    for (const [x, y] of reachableTiles(this.state, active.id)) {
      g.fillStyle(hex(palette.gold), 0.18);
      g.fillRect(this.ox + x * TILE + 4, this.oy + y * TILE + 4, TILE - 8, TILE - 8);
    }
    for (const u of this.state.units) {
      if (canAttack(this.state, active.id, u.id)) {
        const [cx, cy] = this.tileCenter(u.x, u.y);
        g.lineStyle(3, hex(palette.critFailure), 0.9);
        g.strokeCircle(cx, cy, 40);
      }
    }
  }

  private async onClick(p: Phaser.Input.Pointer): Promise<void> {
    if (this.busy || this.state.result) return;
    const active = currentUnit(this.state);
    if (active.side !== 'player') return;
    const x = Math.floor((p.x - this.ox) / TILE);
    const y = Math.floor((p.y - this.oy) / TILE);
    if (x < 0 || y < 0 || x >= this.state.width || y >= this.state.height) return;

    const target = unitAt(this.state, x, y);
    if (target && canAttack(this.state, active.id, target.id)) {
      this.busy = true;
      const { state, outcome } = attack(this.state, this.rng, active.id, target.id);
      await this.playAttack(outcome, active.attackBonus);
      this.state = state;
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

  private onEndTurn(): void {
    if (this.busy || this.state.result || currentUnit(this.state).side !== 'player') return;
    this.state = endTurn(this.state);
    this.refresh();
  }

  private async runEnemy(): Promise<void> {
    if (this.busy || this.state.result || currentUnit(this.state).side !== 'enemy') return;
    this.busy = true;
    const attacker = currentUnit(this.state);
    const { state, events } = enemyTurn(this.state, this.rng);
    for (const e of events) await this.playEvent(e, attacker.attackBonus);
    this.state = state;
    this.busy = false;
    this.refresh();
  }

  private async playEvent(e: AiEvent, bonus: number): Promise<void> {
    if (e.type === 'move') await this.tweenTo(e.unitId, e.x, e.y);
    else if (e.type === 'attack') await this.playAttack(e.outcome, bonus);
  }

  private tweenTo(id: string, x: number, y: number): Promise<void> {
    const [cx, cy] = this.tileCenter(x, y);
    return new Promise((resolve) =>
      this.tweens.add({ targets: this.tokens.get(id), x: cx, y: cy, duration: 260, ease: 'Sine.InOut', onComplete: () => resolve() }),
    );
  }

  private async playAttack(o: AttackOutcome, bonus: number): Promise<void> {
    const a = this.state.units.find((u) => u.id === o.attackerId)!;
    const target = this.state.units.find((u) => u.id === o.targetId)!;
    const verdict = o.critical ? t('battle.critHit') : o.hit ? t('battle.hit') : t('battle.miss');
    await showDiceRoll(this, t('battle.attackTitle', { attacker: a.name, target: target.name }), o.check, bonus, verdict, 'ac');
    const [cx, cy] = this.tileCenter(target.x, target.y);
    const text = o.hit ? `−${o.damage}` : t('battle.miss');
    const pop = this.add
      .text(cx, cy - 30, text, {
        fontFamily: fonts.display,
        fontSize: o.critical ? '40px' : '30px',
        color: o.hit ? palette.critFailure : palette.muted,
        stroke: palette.ink,
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(10);
    await new Promise<void>((resolve) =>
      this.tweens.add({ targets: pop, y: cy - 80, alpha: 0, duration: 800, onComplete: () => resolve() }),
    );
    pop.destroy();
    // Show the new HP right away; refresh() redraws everything after.
    const hp = Math.max(0, target.hp - o.damage);
    this.updateToken({ ...target, hp });
  }

  private showResult(): void {
    const won = this.state.result === 'won';
    const game = getState();
    setState({ ...game, rngState: this.rng.getState() });
    this.endTurnBtn.setEnabled(false);
    this.header.setText(t(won ? 'battle.victory' : 'battle.defeat'));
    this.hint.setText(t(won ? 'battle.victoryHint' : 'battle.defeatHint'));
    const { width, height } = this.scale;
    new Button(this, width / 2, height - 40, t('battle.continue'), () => {
      this.game.events.emit(BATTLE_DONE, won ? 'won' : 'lost');
    }, { width: 260 }).setDepth(20);
  }
}
