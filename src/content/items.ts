import raw from '../../content/items.json';
import type { Locale } from '../i18n/i18n';
import type { Effect } from './spells';

type Localized = Partial<Record<Locale, string>> & { en: string };

/** A consumable: potions, powders and charms you carry between fights. */
export interface ItemDef {
  id: string;
  icon: string;
  price: number;
  heal?: number;
  /** Willpower restored in battle. */
  willpower?: number;
  /** Only useful in battle (cannot be used from the inventory screen). */
  battleOnly?: boolean;
  /** Hits every enemy within this many tiles of the user instead of the user. */
  enemiesWithin?: number;
  effects?: Effect[];
  name: Localized;
  desc: Localized;
}

export const ITEMS: Record<string, ItemDef> = Object.fromEntries((raw as ItemDef[]).map((i) => [i.id, i]));

export function item(id: string): ItemDef {
  const i = ITEMS[id];
  if (!i) throw new Error(`Unknown item ${id}`);
  return i;
}

export const itemName = (id: string, locale: Locale) => item(id).name[locale] ?? item(id).name.en;
export const itemDesc = (id: string, locale: Locale) => item(id).desc[locale] ?? item(id).desc.en;
