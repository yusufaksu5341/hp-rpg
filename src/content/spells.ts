import rawSpells from '../../content/spells.json';
import type { AbilityId, RaceId } from '../core/state';
import type { Locale } from '../i18n/i18n';

export type SpellKind = 'attack' | 'save' | 'heal' | 'ward';
export type StatusId = 'stunned' | 'disarmed' | 'slowed' | 'burning' | 'pushed' | 'shielded';
export type Rarity = 'common' | 'uncommon' | 'rare';

export interface SpellDef {
  id: string;
  /** PotterDB slug: content/data/potterdb-spells.json */
  potterdb: string;
  icon: string;
  kind: SpellKind;
  target: 'enemy' | 'ally';
  range: number;
  cooldown: number;
  rarity: Rarity;
  /** 'common' or race ids that can learn it; 'enemy' spells are never offered to the player. */
  pools: ('common' | 'enemy' | RaceId)[];
  damage?: string;
  save?: AbilityId;
  status?: { id: StatusId; turns: number };
  /** Heal dice or flat shield points. */
  amount?: string;
  name: Partial<Record<Locale, string>> & { en: string };
  incantation: string;
  /** Risky, powerful spells: roll a d20 to land them, and they hit at full power if they do. */
  gamble?: boolean;
}

const KINDS: SpellKind[] = ['attack', 'save', 'heal', 'ward'];
const STATUSES: StatusId[] = ['stunned', 'disarmed', 'slowed', 'burning', 'pushed', 'shielded'];

export function parseSpell(raw: unknown): SpellDef {
  const s = raw as SpellDef;
  if (!s.id || !KINDS.includes(s.kind)) throw new Error(`Spell ${s.id}: bad kind ${s.kind}`);
  if (!(s.range >= 1) || !(s.cooldown >= 0)) throw new Error(`Spell ${s.id}: bad range/cooldown`);
  if (s.kind === 'save' && !s.save) throw new Error(`Spell ${s.id}: save spell without save ability`);
  if ((s.kind === 'heal' || s.kind === 'ward') && !s.amount) throw new Error(`Spell ${s.id}: needs amount`);
  if (s.status && !STATUSES.includes(s.status.id)) throw new Error(`Spell ${s.id}: bad status ${s.status.id}`);
  if (!s.pools?.length) throw new Error(`Spell ${s.id}: no pools`);
  return s;
}

export const SPELLS: Record<string, SpellDef> = Object.fromEntries(
  (rawSpells as unknown[]).map((r) => {
    const s = parseSpell(r);
    return [s.id, s];
  }),
);

export function spell(id: string): SpellDef {
  const s = SPELLS[id];
  if (!s) throw new Error(`Unknown spell ${id}`);
  return s;
}

export function spellName(id: string, locale: Locale): string {
  const s = spell(id);
  return s.name[locale] ?? s.name.en;
}

/** Spells this race may learn during a run. */
export function spellPool(race: RaceId): SpellDef[] {
  return Object.values(SPELLS).filter((s) => s.pools.includes('common') || s.pools.includes(race));
}
