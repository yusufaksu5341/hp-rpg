import Phaser from 'phaser';
import { RACES } from '../content/races';
import { storyFor } from '../content/stories';
import { getState, setState } from '../game/session';
import { i18n, t } from '../i18n';
import { StoryRunner, type BattleResult, type Beat } from '../narrative/StoryRunner';
import { drawBackdrop } from '../ui/Backdrop';
import { Button } from '../ui/kit/Button';
import { DialogueBox } from '../ui/kit/DialogueBox';
import { showDiceRoll } from '../ui/kit/DicePanel';
import { fonts, palette } from '../ui/theme';

export const BATTLE_DONE = 'battle:done';

/** Plays the current chapter's Ink story: narration, choices, dice and battles. */
export class StoryScene extends Phaser.Scene {
  private runner!: StoryRunner;
  private dialogue!: DialogueBox;
  private backdrop?: Phaser.GameObjects.Graphics;

  constructor() {
    super('Story');
  }

  create(): void {
    const state = getState();
    this.backdrop = drawBackdrop(this, 'road');
    this.dialogue = new DialogueBox(this);
    this.runner = new StoryRunner(storyFor(i18n.locale), state);
    if (state.storyState) this.runner.loadState(state.storyState);
    else this.runner.goTo(RACES[state.player.race].startKnot);
    void this.play();
  }

  private persist(): void {
    setState({ ...this.runner.state, storyState: this.runner.saveState() });
  }

  private async play(): Promise<void> {
    // Loaded mid-battle: fight it again before the story continues.
    const pending = this.runner.pendingBattle;
    if (pending) await this.playBeat({ kind: 'battle', id: pending });
    for (;;) {
      const beats = this.runner.next();
      for (const beat of beats) await this.playBeat(beat);
      const choices = this.runner.choices();
      if (choices.length === 0) {
        if (this.runner.ended) return this.showEnd();
        if (beats.length === 0) throw new Error('Story is stuck: no beats, no choices, not ended');
        continue; // a battle just resumed the story
      }
      this.persist();
      const picked = await this.dialogue.showChoices(
        choices.map((c) => ({
          text: c.text,
          badge: c.check
            ? t('choice.badge', {
                skill: t(`skill.${c.check.skill}`),
                dc: c.check.dc,
                chance: Math.round(c.check.chance * 100),
              })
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
        if (bg) this.backdrop = drawBackdrop(this, bg.slice(3), this.backdrop);
        if (beat.text) await this.dialogue.showLine(beat.speaker, beat.text);
        return;
      }
      case 'roll':
        this.dialogue.setVisible(false);
        await showDiceRoll(this, t('dice.checkTitle', { skill: t(`skill.${beat.skill}`) }), beat.check, beat.modifier);
        this.dialogue.setVisible(true);
        return;
      case 'battle': {
        this.persist();
        const result = await this.runBattle(beat.id);
        this.runner.resumeAfterBattle(result);
        this.persist();
        return;
      }
    }
  }

  private runBattle(encounterId: string): Promise<BattleResult> {
    return new Promise((resolve) => {
      this.game.events.once(BATTLE_DONE, (result: BattleResult) => {
        this.scene.stop('Battle');
        this.scene.wake();
        resolve(result);
      });
      this.scene.sleep();
      this.scene.run('Battle', { encounterId });
    });
  }

  private showEnd(): void {
    const { width, height } = this.scale;
    setState({ ...this.runner.state, storyState: undefined, chapter: 'chapter1_end' });
    this.dialogue.setVisible(false);
    this.add.rectangle(0, 0, width, height, 0x05040a, 0.75).setOrigin(0).setDepth(20);
    this.add
      .text(width / 2, height / 2 - 60, t('story.end'), { fontFamily: fonts.display, fontSize: '38px', color: palette.bone })
      .setOrigin(0.5)
      .setDepth(21);
    this.add
      .text(width / 2, height / 2, t('story.thanks'), { fontFamily: fonts.body, fontSize: '22px', color: palette.muted })
      .setOrigin(0.5)
      .setDepth(21);
    new Button(this, width / 2, height / 2 + 80, t('story.backToTitle'), () => this.scene.start('Title'), {
      width: 300,
    }).setDepth(21);
  }
}
