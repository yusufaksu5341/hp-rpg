import raw from '../../content/prophet.json';
import { ENCOUNTERS, knowsBossFlag } from '../combat/encounters';
import type { GameState, RaceId } from '../core/state';
import type { Locale } from '../i18n/i18n';
import { hintFlag } from './events';

type Localized = Partial<Record<Locale, string>> & { en: string };

/** What reading a story does, besides telling you the news. */
export type ProphetEffect =
  /** Tips you off: that event turns up much more often this act. */
  | { type: 'hint'; event: string }
  /** Shops charge this many percent more (or less, if negative) from now on. */
  | { type: 'prices'; percent: number }
  /** Gives you something to hold on to. */
  | { type: 'galleons'; amount: number }
  /** Reveals the act's boss and its weakness: it takes double damage from that spell. */
  | { type: 'boss'; encounter: string };

export interface ProphetDef {
  id: string;
  minRow: number;
  /** Last row this story can run (general news fits a stage of the road). */
  maxRow?: number;
  /** Acts the story belongs to in the timeline (both when omitted). */
  acts?: number[];
  race?: RaceId;
  companion?: string;
  flag?: string;
  spell?: string;
  effect?: ProphetEffect;
  headline: Localized;
  body: Localized;
}

export const PROPHET: ProphetDef[] = raw as ProphetDef[];

/** Rows after which an owl brings the paper. Row 7 always carries news of the act's boss. */
export const PROPHET_ROWS = [1, 4, 7, 10];
export const BOSS_NEWS_ROW = 7;

/** Flag holding the extra percent shops charge after Prophet news. */
export const PRICE_FLAG = 'prophet_prices';

const fits = (p: ProphetDef, s: GameState) =>
  (!p.acts || p.acts.includes(s.act ?? 1)) &&
  (!p.race || s.player.race === p.race) &&
  (!p.companion || s.party.some((c) => c.id === p.companion)) &&
  (!p.flag || !!s.flags[p.flag]) &&
  (!p.spell || s.spells.includes(p.spell));

/** True if this story depends on something the player did. */
const personal = (p: ProphetDef) => !!(p.race || p.companion || p.flag || p.spell);

const issueFlag = (s: GameState, row: number) => `prophet@${s.act ?? 1}:${row}`;

/** The boss story for this act, built from the boss encounter. */
function bossStory(state: GameState): ProphetDef | null {
  const def = ENCOUNTERS[state.boss];
  if (!def?.prophet) return null;
  return { id: `boss:${def.id}`, minRow: 0, ...def.prophet, effect: { type: 'boss', encounter: def.id } };
}

/**
 * The paper due at the player's current row, if any. Row 7 brings news of the
 * boss waiting at the end of the act. Otherwise stories about what the player
 * did come first, then a seeded pick from the general news for this act and
 * stage of the road. Each story runs at most once per run.
 */
export function prophetFor(state: GameState): (ProphetDef & { flag: string }) | null {
  const row = state.position?.row;
  if (row === undefined || !PROPHET_ROWS.includes(row) || state.flags[issueFlag(state, row)]) return null;
  const flag = issueFlag(state, row);
  if (row === BOSS_NEWS_ROW) {
    const boss = bossStory(state);
    if (boss) return { ...boss, flag };
  }
  const seen = (p: ProphetDef) => Object.values(state.flags).includes(p.id);
  const options = PROPHET.filter((p) => row >= p.minRow && row <= (p.maxRow ?? 99) && !seen(p) && fits(p, state));
  const mine = options.filter(personal);
  const pool = mine.length ? mine : options;
  if (pool.length === 0) return null;
  // Different runs (seeds) read different papers; the same run always gets the same one.
  const h = Math.abs(Math.imul((state.seed + (state.act ?? 1) * 7919) ^ (row * 2654435761), 2246822519)) >>> 0;
  return { ...pool[h % pool.length]!, flag };
}

/** Mark the paper read and apply what the story does. */
export function readProphet(state: GameState, story: ProphetDef & { flag: string }): GameState {
  const flags = { ...state.flags, [story.flag]: story.id };
  const e = story.effect;
  if (e?.type === 'hint') flags[hintFlag(e.event)] = true;
  if (e?.type === 'prices') flags[PRICE_FLAG] = Number(flags[PRICE_FLAG] ?? 0) + e.percent;
  if (e?.type === 'boss') flags[knowsBossFlag(e.encounter)] = true;
  const s = { ...state, flags };
  return e?.type === 'galleons' ? { ...s, galleons: Math.max(0, s.galleons + e.amount) } : s;
}
