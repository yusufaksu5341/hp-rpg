import { Story } from 'inkjs';
import { skillCheck, successChance, type SkillCheckResult } from '../core/dice';
import { Rng } from '../core/rng';
import { isSkillId, skillModifier, type SkillId } from '../core/skills';
import { ABILITY_IDS, changeAbility, changeGalleons, changeHp, changeMaxHp, type AbilityId, type FlagValue, type GameState } from '../core/state';
import { addBoon, addItem, gainGalleons, learnSpell, randomBoon, spellChoices } from '../run/run';
import { MAX_COMPANIONS, canRecruit, recruit } from '../run/party';
import { changeHonour, honourAllows } from '../run/honour';

export type Beat =
  | { kind: 'text'; speaker?: string; text: string; tags: string[] }
  | { kind: 'roll'; skill: SkillId; modifier: number; check: SkillCheckResult }
  | { kind: 'battle'; id: string }
  | { kind: 'reward'; reward: 'spell' | 'boon' | 'companion' | 'galleons' | 'hp' | 'max_hp' | 'stat' | 'item' | 'refused' | 'honour'; id?: string; amount?: number };

export interface ChoiceView {
  index: number;
  text: string;
  check?: { skill: SkillId; dc: number; modifier: number; chance: number };
}

export type BattleResult = 'won' | 'lost';

/** Ink `check()` return values. */
const CHECK_CODE = { critical_success: 2, success: 1, failure: 0, critical_failure: -1 } as const;

type ResourceKey = 'galleons' | 'hp' | 'max_hp';
const RESOURCE_KEYS: readonly ResourceKey[] = ['galleons', 'hp', 'max_hp'];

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
  /** Ink path to continue from after the battle (`# battle:<id>:<path>`). */
  private battleResume: string | null = null;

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

  /** Replace the game state (e.g. after an event battle changed HP). Keeps dice in sync. */
  setState(next: GameState): void {
    this.gameState = next;
    this.rng.setState(next.rngState);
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
        const [, id, resume] = battle.split(':');
        this.battleId = id ?? '';
        this.battleResume = resume ?? null;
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
    this.battleResume = null;
  }

  choose(index: number): void {
    this.story.ChooseChoiceIndex(index);
  }

  resumeAfterBattle(result: BattleResult): void {
    if (!this.battleId) throw new Error('No battle in progress');
    this.setVar('battle_result', result);
    // Ink evaluates ahead of the current line, so the story stops with -> DONE at the
    // battle and continues from a separate path that reads battle_result fresh.
    if (this.battleResume) this.story.ChoosePathString(this.battleResume);
    this.battleId = null;
    this.battleResume = null;
  }

  saveState(): string {
    return JSON.stringify({ ink: this.story.state.toJson(), battleId: this.battleId, battleResume: this.battleResume });
  }

  loadState(json: string): void {
    const saved = JSON.parse(json) as { ink: string; battleId?: string | null; battleResume?: string | null };
    this.story.state.LoadJson(saved.ink);
    this.battleId = saved.battleId ?? null;
    this.battleResume = saved.battleResume ?? null;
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
        const key = resource as ResourceKey;
        if (!RESOURCE_KEYS.includes(key)) throw new Error(`Unknown resource in Ink gain(): ${String(resource)}`);
        const n = Number(amount);
        const s = this.gameState;
        if (key === 'galleons') this.gameState = n > 0 ? gainGalleons(s, n) : changeGalleons(s, n);
        else if (key === 'hp') this.gameState = changeHp(s, n);
        else this.gameState = changeMaxHp(s, n);
        this.pending.push({ kind: 'reward', reward: key, amount: n });
      },
      false,
    );
    this.story.BindExternalFunction(
      'learn_spell',
      (id: unknown) => {
        let spellId = String(id);
        if (spellId === 'random') {
          const pick = spellChoices(this.gameState, this.rng, 1)[0];
          this.gameState = { ...this.gameState, rngState: this.rng.getState() };
          if (!pick) return false;
          spellId = pick.id;
        }
        if (this.gameState.spells.includes(spellId)) return false;
        const before = this.gameState.honour;
        this.gameState = learnSpell(this.gameState, spellId);
        this.pending.push({ kind: 'reward', reward: 'spell', id: spellId });
        // An Unforgivable Curse stains your name as soon as you learn it.
        if (this.gameState.honour !== before) this.pending.push({ kind: 'reward', reward: 'honour', amount: this.gameState.honour - before });
        return true;
      },
      false,
    );
    this.story.BindExternalFunction(
      'boon',
      (id: unknown) => {
        let boonId: string | null = String(id);
        if (boonId === 'random') {
          boonId = randomBoon(this.gameState, this.rng);
          this.gameState = { ...this.gameState, rngState: this.rng.getState() };
        }
        if (!boonId || this.gameState.boons.includes(boonId)) return false;
        this.gameState = addBoon(this.gameState, boonId);
        this.pending.push({ kind: 'reward', reward: 'boon', id: boonId });
        return true;
      },
      false,
    );
    this.story.BindExternalFunction(
      'recruit',
      (id: unknown) => {
        const cid = String(id);
        if (!canRecruit(this.gameState, cid)) return false;
        if (!honourAllows(this.gameState, cid)) {
          // They have heard what you did with your wand.
          this.pending.push({ kind: 'reward', reward: 'refused', id: cid });
          return false;
        }
        this.gameState = recruit(this.gameState, cid);
        this.pending.push({ kind: 'reward', reward: 'companion', id: cid });
        return true;
      },
      false,
    );
    this.story.BindExternalFunction(
      'stat',
      (id: unknown, delta: unknown) => {
        const key = String(id) as AbilityId;
        if (!ABILITY_IDS.includes(key)) throw new Error(`Unknown ability in Ink stat(): ${String(id)}`);
        this.gameState = changeAbility(this.gameState, key, Number(delta));
        this.pending.push({ kind: 'reward', reward: 'stat', id: key, amount: Number(delta) });
      },
      false,
    );
    this.story.BindExternalFunction(
      'item',
      (id: unknown, count: unknown) => {
        this.gameState = addItem(this.gameState, String(id), Number(count));
        this.pending.push({ kind: 'reward', reward: 'item', id: String(id), amount: Number(count) });
      },
      false,
    );
    this.story.BindExternalFunction(
      'honour',
      (delta: unknown) => {
        this.gameState = changeHonour(this.gameState, Number(delta));
        this.pending.push({ kind: 'reward', reward: 'honour', amount: Number(delta) });
      },
      false,
    );
    this.story.BindExternalFunction('act', () => this.gameState.act ?? 1, true);
    this.story.BindExternalFunction('has_companion', (id: unknown) => this.gameState.party.some((c) => c.id === String(id)), true);
    this.story.BindExternalFunction('has_flag', (id: unknown) => !!this.gameState.flags[String(id)], true);
    this.story.BindExternalFunction('party_full', () => this.gameState.party.length >= MAX_COMPANIONS, true);
    this.story.BindExternalFunction('has_spell', (id: unknown) => this.gameState.spells.includes(String(id)), true);
    this.story.BindExternalFunction('galleons', () => this.gameState.galleons, true);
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
