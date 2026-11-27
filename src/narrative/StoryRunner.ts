import { Story } from 'inkjs';
import { skillCheck, successChance, type SkillCheckResult } from '../core/dice';
import { Rng } from '../core/rng';
import { isSkillId, skillModifier, type SkillId } from '../core/skills';
import { changeResource, type FlagValue, type GameState, type ResourceKey } from '../core/state';

export type Beat =
  | { kind: 'text'; speaker?: string; text: string; tags: string[] }
  | { kind: 'roll'; skill: SkillId; modifier: number; check: SkillCheckResult }
  | { kind: 'battle'; id: string };

export interface ChoiceView {
  index: number;
  text: string;
  check?: { skill: SkillId; dc: number; modifier: number; chance: number };
}

export type BattleResult = 'won' | 'lost';

/** Ink `check()` return values. */
const CHECK_CODE = { critical_success: 2, success: 1, failure: 0, critical_failure: -1 } as const;

const RESOURCE_KEYS: readonly ResourceKey[] = ['supplies', 'galleons', 'morale', 'renown'];

/** "Warden: Who goes there?" → speaker + text. Narration has no prefix. */
const SPEAKER_LINE = /^([A-Z][\p{L}' .-]{0,30}):\s+(.+)$/u;

/**
 * Runs an Ink story against the game state. Turns Ink output into beats the
 * scenes can play one by one; dice are rolled here with the saved Rng.
 */
export class StoryRunner {
  private readonly story: Story;
  private gameState: GameState;
  private readonly rng: Rng;
  private pending: Beat[] = [];
  private battleId: string | null = null;

  constructor(json: string, state: GameState) {
    this.story = new Story(json);
    this.gameState = state;
    this.rng = Rng.fromState(state.rngState);
    this.bindExternals();
    this.setVar('race', state.player.race);
    this.setVar('player_name', state.player.name);
  }

  /** Validates and parses a `check:<skill>:<dc>` tag. */
  static parseCheckTag(tag: string): { skill: SkillId; dc: number } {
    const [, skill, dcStr] = tag.split(':');
    const dc = Number(dcStr);
    if (!isSkillId(skill)) throw new Error(`Unknown skill in Ink tag "${tag}": ${String(skill)}`);
    if (!Number.isInteger(dc)) throw new Error(`Bad DC in Ink tag "${tag}"`);
    return { skill, dc };
  }

  get state(): GameState {
    return this.gameState;
  }

  /** Battle the story is paused on, if any (survives save/load). */
  get pendingBattle(): string | null {
    return this.battleId;
  }

  get ended(): boolean {
    return !this.battleId && !this.story.canContinue && this.story.currentChoices.length === 0;
  }

  /** Continue until the next choice, battle or the end. */
  next(): Beat[] {
    const beats: Beat[] = [];
    while (this.story.canContinue && !this.battleId) {
      this.pending = [];
      const raw = this.story.Continue()?.trim() ?? '';
      beats.push(...this.pending);
      const tags = this.story.currentTags ?? [];
      const battle = tags.find((tag) => tag.startsWith('battle:'));
      const rest = tags.filter((tag) => tag !== battle);
      if (raw || rest.length) beats.push(textBeat(raw, rest));
      if (battle) {
        this.battleId = battle.slice('battle:'.length);
        beats.push({ kind: 'battle', id: this.battleId });
      }
    }
    return beats;
  }

  choices(): ChoiceView[] {
    if (this.battleId) return [];
    return this.story.currentChoices.map((choice) => {
      const view: ChoiceView = { index: choice.index, text: choice.text.trim() };
      const tag = choice.tags?.find((t) => t.startsWith('check:'));
      if (tag) {
        const { skill, dc } = StoryRunner.parseCheckTag(tag);
        const modifier = skillModifier(this.gameState.player, skill);
        view.check = { skill, dc, modifier, chance: successChance(modifier, dc) };
      }
      return view;
    });
  }

  /** Jump to a knot, e.g. the race's origin chapter. */
  goTo(path: string): void {
    this.story.ChoosePathString(path);
    this.battleId = null;
  }

  choose(index: number): void {
    this.story.ChooseChoiceIndex(index);
  }

  resumeAfterBattle(result: BattleResult): void {
    if (!this.battleId) throw new Error('No battle in progress');
    this.setVar('battle_result', result);
    this.battleId = null;
  }

  saveState(): string {
    return JSON.stringify({ ink: this.story.state.toJson(), battleId: this.battleId });
  }

  loadState(json: string): void {
    const saved = JSON.parse(json) as { ink: string; battleId?: string | null };
    this.story.state.LoadJson(saved.ink);
    this.battleId = saved.battleId ?? null;
  }

  private setVar(name: string, value: string): void {
    const vars = this.story.variablesState as unknown as Record<string, unknown>;
    if (this.story.variablesState.GetVariableWithName(name) !== null) vars[name] = value;
  }

  private bindExternals(): void {
    // lookaheadSafe=false: these have side effects and must run exactly once.
    this.story.BindExternalFunction(
      'check',
      (skill: unknown, dc: unknown) => {
        if (!isSkillId(skill)) throw new Error(`Unknown skill in Ink check(): ${String(skill)}`);
        const modifier = skillModifier(this.gameState.player, skill);
        const check = skillCheck(this.rng, { modifier, dc: Number(dc) });
        this.gameState = { ...this.gameState, rngState: this.rng.getState() };
        this.pending.push({ kind: 'roll', skill, modifier, check });
        return CHECK_CODE[check.outcome];
      },
      false,
    );
    this.story.BindExternalFunction(
      'set_flag',
      (name: unknown, value: unknown) => {
        this.gameState = {
          ...this.gameState,
          flags: { ...this.gameState.flags, [String(name)]: value as FlagValue },
        };
      },
      false,
    );
    this.story.BindExternalFunction(
      'gain',
      (resource: unknown, amount: unknown) => {
        if (!RESOURCE_KEYS.includes(resource as ResourceKey)) {
          throw new Error(`Unknown resource in Ink gain(): ${String(resource)}`);
        }
        this.gameState = changeResource(this.gameState, resource as ResourceKey, Number(amount));
      },
      false,
    );
    this.story.BindExternalFunction(
      'faction',
      (id: unknown, delta: unknown) => {
        const key = String(id);
        const factions = { ...this.gameState.factions, [key]: (this.gameState.factions[key] ?? 0) + Number(delta) };
        this.gameState = { ...this.gameState, factions };
      },
      false,
    );
  }
}

function textBeat(raw: string, tags: string[]): Beat {
  const match = SPEAKER_LINE.exec(raw);
  return match
    ? { kind: 'text', speaker: match[1]!, text: match[2]!, tags }
    : { kind: 'text', text: raw, tags };
}
