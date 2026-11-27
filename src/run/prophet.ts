import raw from '../../content/prophet.json';
import type { GameState, RaceId } from '../core/state';
import type { Locale } from '../i18n/i18n';

type Localized = Partial<Record<Locale, string>> & { en: string };

export interface ProphetDef {
  id: string;
  minRow: number;
  race?: RaceId;
  companion?: string;
  flag?: string;
  spell?: string;
  headline: Localized;
  body: Localized;
}

export const PROPHET: ProphetDef[] = raw as ProphetDef[];

/** Rows after which an owl brings the paper. */
export const PROPHET_ROWS = [1, 4, 7, 10];

const fits = (p: ProphetDef, s: GameState) =>
  (!p.race || s.player.race === p.race) &&
  (!p.companion || s.party.some((c) => c.id === p.companion)) &&
  (!p.flag || !!s.flags[p.flag]) &&
  (!p.spell || s.spells.includes(p.spell));

/** True if this story depends on something the player did. */
const personal = (p: ProphetDef) => !!(p.race || p.companion || p.flag || p.spell);

/**
 * The paper due at the player's current row, if any: stories about what the
 * player did come first, then the general news for this stage of the road.
 * Each story runs at most once per run.
 */
export function prophetFor(state: GameState): (ProphetDef & { flag: string }) | null {
  const row = state.position?.row;
  if (row === undefined || !PROPHET_ROWS.includes(row) || state.flags[`prophet@${row}`]) return null;
  const seen = (p: ProphetDef) => Object.values(state.flags).includes(p.id);
  const options = PROPHET.filter((p) => row >= p.minRow && !seen(p) && fits(p, state));
  const pick = options.find(personal) ?? options.sort((a, b) => b.minRow - a.minRow)[0];
  return pick ? { ...pick, flag: `prophet@${row}` } : null;
}
