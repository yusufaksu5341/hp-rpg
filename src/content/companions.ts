import type { UnitSpec } from '../combat/battle';
import type { Look, RaceId } from '../core/state';
import { isRaceId } from '../core/state';
import type { Locale } from '../i18n/i18n';
import { SPELLS } from './spells';

type Localized = Partial<Record<Locale, string>> & { en: string };

/** A recruitable companion: who they are and how they fight. */
export interface CompanionDef
  extends Pick<UnitSpec, 'maxHp' | 'ac' | 'move' | 'attackBonus' | 'damage' | 'range' | 'spellAttack' | 'saveDc' | 'saves'> {
  id: string;
  race: RaceId;
  name: Localized;
  role: Localized;
  spells: string[];
  look: Look;
  size?: number;
  /** Honour the player needs before they will join (or stay). */
  minHonour: number;
}

export function parseCompanion(raw: unknown): CompanionDef {
  const c = raw as CompanionDef;
  if (!c.id || !isRaceId(c.race)) throw new Error(`Companion ${c.id}: bad id or race`);
  if (!(c.maxHp > 0) || !(c.ac > 0) || !(c.move > 0)) throw new Error(`Companion ${c.id}: bad stats`);
  for (const s of c.spells) if (!SPELLS[s]) throw new Error(`Companion ${c.id}: unknown spell ${s}`);
  if (!c.look?.head) throw new Error(`Companion ${c.id}: missing look`);
  if (!Number.isInteger(c.minHonour)) throw new Error(`Companion ${c.id}: missing minHonour`);
  return c;
}

const modules = import.meta.glob<{ default: unknown }>('../../content/companions/*.json', { eager: true });

export const COMPANIONS: Record<string, CompanionDef> = Object.fromEntries(
  Object.values(modules).map((m) => {
    const c = parseCompanion(m.default);
    return [c.id, c];
  }),
);

export function companion(id: string): CompanionDef {
  const c = COMPANIONS[id];
  if (!c) throw new Error(`Unknown companion ${id}`);
  return c;
}

export const companionName = (id: string, locale: Locale) => companion(id).name[locale] ?? companion(id).name.en;
