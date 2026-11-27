import rawBoons from '../../content/boons.json';
import type { Locale } from '../i18n/i18n';

export interface BoonMods {
  spellAttack?: number;
  damage?: number;
  maxHp?: number;
  move?: number;
  range?: number;
  ac?: number;
  enemyAttack?: number;
  cooldown?: number;
  healAfterBattle?: number;
  shopDiscount?: number;
  galleonGain?: number;
}

export interface BoonDef {
  id: string;
  innate?: boolean;
  icon: string;
  mods: BoonMods;
  name: Partial<Record<Locale, string>> & { en: string };
  desc: Partial<Record<Locale, string>> & { en: string };
}

export const BOONS: Record<string, BoonDef> = Object.fromEntries(
  (rawBoons as BoonDef[]).map((b) => [b.id, b]),
);

export function boon(id: string): BoonDef {
  const b = BOONS[id];
  if (!b) throw new Error(`Unknown boon ${id}`);
  return b;
}

/** Sum every numeric modifier across the given boons. */
export function totalMods(ids: string[]): Required<BoonMods> {
  const total: Required<BoonMods> = {
    spellAttack: 0, damage: 0, maxHp: 0, move: 0, range: 0, ac: 0, enemyAttack: 0,
    cooldown: 0, healAfterBattle: 0, shopDiscount: 0, galleonGain: 0,
  };
  for (const id of ids) {
    for (const [k, v] of Object.entries(boon(id).mods)) total[k as keyof BoonMods] += v ?? 0;
  }
  return total;
}

export const localized = (t: Partial<Record<Locale, string>> & { en: string }, locale: Locale) => t[locale] ?? t.en;
