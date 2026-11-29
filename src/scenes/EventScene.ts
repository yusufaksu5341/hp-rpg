import { settleHonour } from '../run/honour';
import { item, itemName } from '../content/items';
import type { AbilityId } from '../core/state';
import Phaser from 'phaser';
import { addPauseControl } from '../ui/kit/PauseButton';
import { boon, localized } from '../content/boons';
import { spell, spellName } from '../content/spells';
import { storyFor } from '../content/stories';
import { changeHp } from '../core/state';
import { advance, getState, setState } from '../game/session';
import { i18n, t } from '../i18n';
import { StoryRunner, type BattleResult, type Beat } from '../narrative/StoryRunner';
import { leaveStep } from '../run/flow';
import { applyBattleHp } from '../run/party';
import { companionName } from '../content/companions';
import { artForTag, paintingBackdrop } from '../ui/Backdrop';
import { DialogueBox } from '../ui/kit/DialogueBox';
import { showDiceRoll } from '../ui/kit/DicePanel';
import { drawRunHud } from '../ui/kit/RunHud';
import { Tooltip } from '../ui/kit/Tooltip';
import { fonts, hex, palette } from '../ui/theme';

export const BATTLE_DONE = 'battle:done';

export interface BattleDone {
  result: BattleResult;
  /** HP left per battle unit id ('player', 'companion:<id>'). */
  hp: Record<string, number>;
  rngState: number;
  /** Consumables left after the fight. */
  items: Record<string, number>;
  /** Unforgivable Curses the party cast. */
  dishonour: number;
}

/** Plays the pending Ink event: narration, choices, dice, rewards and event battles. */
export class EventScene extends Phaser.Scene {
  private runner!: StoryRunner;
  private dialogue!: DialogueBox;
  private backdrop?: Phaser.GameObjects.Image;

  constructor() {
    super('Event');
  }

  create(): void {
    const state = getState();
    const pending = state.pending;
    if (pending?.type !== 'event') throw new Error('EventScene needs a pending event');
    this.backdrop = paintingBackdrop(this, 'event', 0.4);
    drawRunHud(this, state, new Tooltip(this));
    addPauseControl(this);
    this.dialogue = new DialogueBox(this);
    this.runner = new StoryRunner(storyFor(i18n.locale), state);
    if (state.storyState) this.runner.loadState(state.storyState);
    else this.runner.goTo(pending.eventId);
    void this.play();
  }

  private persist(): void {
    setState({ ...this.runner.state, storyState: this.runner.saveState() });
  }

  private async play(): Promise<void> {
    const pendingBattle = this.runner.pendingBattle;
    if (pendingBattle) await this.playBeat({ kind: 'battle', id: pendingBattle });
    for (;;) {
      const beats = this.runner.next();
      for (const beat of beats) await this.playBeat(beat);
      if (this.runner.state.status === 'dead') return advance(this, this.runner.state);
      const choices = this.runner.choices();
      if (choices.length === 0) {
        if (this.runner.ended) return advance(this, leaveStep(this.runner.state));
        if (beats.length === 0) throw new Error('Event is stuck: no beats, no choices, not ended');
        continue;
      }
      this.persist();
      const picked = await this.dialogue.showChoices(
        choices.map((c) => ({
          text: c.text,
          badge: c.check
            ? t('choice.badge', { skill: t(`skill.${c.check.skill}`), dc: c.check.dc, chance: Math.round(c.check.chance * 100) })
            : undefined,
        })),
      );
      this.runner.choose(choices[picked]!.index);
    }
  }

  private async playBeat(beat: Beat): Promise<void> {
    switch (beat.kind) {
      case 'text': {
        const bg = beat.tags.find((tag) => tag.startsWith('bg:'));
        if (bg) this.backdrop = paintingBackdrop(this, artForTag(bg.slice(3)), 0.4, this.backdrop);
        if (beat.text) await this.dialogue.showLine(beat.speaker, beat.text);
        return;
      }
      case 'roll':
        this.dialogue.setVisible(false);
        await showDiceRoll(this, t('dice.checkTitle', { skill: t(`skill.${beat.skill}`) }), beat.check, beat.modifier);
        this.dialogue.setVisible(true);
        return;
      case 'reward':
        await this.toast(beat);
        return;
      case 'battle': {
        this.persist();
        const done = await this.runBattle(beat.id);
        // Losing an event fight leaves you beaten, not dead. Fallen companions are gone either way.
        const playerHp = done.result === 'lost' ? 1 : (done.hp.player ?? this.runner.state.hp);
        const { state: withParty, fallen } = applyBattleHp(this.runner.state, done.hp);
        const { state: settled, left } = settleHonour(withParty, done.dishonour);
        this.runner.setState({ ...changeHp({ ...settled, hp: playerHp }, 0), rngState: done.rngState, items: done.items });
        for (const id of fallen) await this.banner(t('party.fallen', { name: companionName(id, i18n.locale) }), 'foe-hood', palette.failure);
        for (const id of left) await this.banner(t('party.left', { name: companionName(id, i18n.locale) }), 'foe-hood', palette.failure);
        this.runner.resumeAfterBattle(done.result);
        this.persist();
        return;
      }
    }
  }

  /** Short gold banner for a gain or loss coming out of the event. */
  private toast(beat: Extract<Beat, { kind: 'reward' }>): Promise<void> {
    let text = '';
    let icon = 'boon';
    if (beat.reward === 'refused') {
      return this.banner(t('party.refused', { name: companionName(beat.id!, i18n.locale) }), 'foe-hood', palette.failure);
    }
    if (beat.reward === 'honour') {
      const n = beat.amount ?? 0;
      return this.banner(t('event.honour', { n: n > 0 ? `+${n}` : String(n) }), 'boon', n > 0 ? palette.goldBright : palette.failure);
    }
    if (beat.reward === 'companion') {
      text = t('party.joined', { name: companionName(beat.id!, i18n.locale) });
      icon = 'boon';
    } else if (beat.reward === 'spell') {
      text = t('event.spell', { name: spellName(beat.id!, i18n.locale) });
      icon = spell(beat.id!).icon;
    } else if (beat.reward === 'boon') {
      text = t('event.boon', { name: localized(boon(beat.id!).name, i18n.locale) });
      icon = boon(beat.id!).icon;
    } else if (beat.reward === 'stat') {
      const n = beat.amount ?? 0;
      text = t('event.stat', { n: n > 0 ? `+${n}` : String(n), ability: t(`ability.${beat.id as AbilityId}`) });
      icon = 'boon';
    } else if (beat.reward === 'item') {
      const n = beat.amount ?? 0;
      text = t('event.item', { n: n > 0 ? `+${n}` : String(n), name: itemName(beat.id!, i18n.locale) });
      icon = item(beat.id!).icon;
    } else {
      const n = beat.amount ?? 0;
      text = t(`event.${beat.reward}`, { n: n > 0 ? `+${n}` : String(n) });
      icon = beat.reward === 'galleons' ? 'node-shop' : 'hp';
    }
    const good = beat.reward === 'spell' || beat.reward === 'boon' || beat.reward === 'companion' || (beat.amount ?? 0) > 0;
    return this.banner(text, icon, good ? palette.goldBright : palette.failure);
  }

  /** Short banner at the top of the screen for gains, losses and party changes. */
  private banner(text: string, icon: string, color: string): Promise<void> {
    const { width } = this.scale;
    const label = this.add.text(0, 0, text, { fontFamily: fonts.display, fontSize: '24px', color, stroke: palette.ink, strokeThickness: 5 }).setOrigin(0, 0.5);
    const img = this.add.image(-28, 0, `icon-${icon}`).setDisplaySize(40, 40).setTint(hex(color));
    const box = this.add.container(width / 2 - label.width / 2, 120, [img, label]).setDepth(40).setAlpha(0);
    return new Promise((resolve) => {
      this.tweens.add({
        targets: box,
        alpha: 1,
        y: 104,
        duration: 220,
        hold: 900,
        yoyo: true,
        onComplete: () => {
          box.destroy();
          resolve();
        },
      });
    });
  }

  private runBattle(encounterId: string): Promise<BattleDone> {
    return new Promise((resolve) => {
      this.game.events.once(BATTLE_DONE, (done: BattleDone) => {
        this.scene.stop('Battle');
        this.scene.wake();
        resolve(done);
      });
      this.scene.sleep();
      this.scene.run('Battle', { encounterId, fromEvent: true, state: this.runner.state });
    });
  }
}
