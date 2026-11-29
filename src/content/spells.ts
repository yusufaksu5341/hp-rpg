import rawSpells from '../../content/spells.json';
import type { StatusId } from '../combat/types';
import type { AbilityId, RaceId } from '../core/state';
import type { Locale } from '../i18n/i18n';

export type SpellKind = 'attack' | 'save' | 'heal' | 'ward' | 'utility';
export type Rarity = 'common' | 'uncommon' | 'rare';
/** 'self' spells target the caster; 'fallen' targets a downed ally. */
export type SpellTarget = 'enemy' | 'ally' | 'self' | 'fallen';

/** One rule a spell applies to whoever it hits. Run by src/combat/effects.ts. */
export type Effect =
  | { type: 'status'; status: StatusId; turns: number; chance?: number }
  | { type: 'disarm'; chance: number; distance: number }
  | { type: 'push'; tiles: number }
  | { type: 'pull'; tiles: number }
  | { type: 'cleanse'; statuses: StatusId[] | 'harmful' }
  | { type: 'revive'; hp: number }
  | { type: 'summon'; unit: 'snake'; turns: number }
  | { type: 'rubble'; damage: number }
  | { type: 'pierce' }
  | { type: 'cooldown'; turns: number };

export interface SpellDef {
  id: string;
  /** PotterDB slug: content/data/potterdb-spells.json */
  potterdb?: string;
  icon: string;
  kind: SpellKind;
  target: SpellTarget;
  /** Uses the turn's action (default) or its bonus action. */
  cost?: 'action' | 'bonus';
  range: number;
  cooldown: number;
  rarity: Rarity;
  /** 'common' or race ids that can learn it at random; 'enemy' spells are never offered. */
  pools: ('common' | 'enemy' | 'signature' | RaceId)[];
  /** Character this spell belongs to: only learned by meeting or beating them. */
  signature?: string;
  damage?: string;
  save?: AbilityId;
  /** Heal dice or flat shield points. */
  amount?: string;
  /** Also hits everyone (friend or foe) within this many tiles of the target. */
  area?: number;
  effects?: Effect[];
  name: Partial<Record<Locale, string>> & { en: string };
  /** One line on what makes the spell different. */
  desc: Partial<Record<Locale, string>> & { en: string };
  incantation: string;
  /** Risky, powerful spells: roll a d20 to land them, and they hit at full power if they do. */
  gamble?: boolean;
  /** Avada Kedavra, Crucio, Imperio: no shield or Protego stops them, and using them costs honour. */
  unforgivable?: boolean;
  /** Can only be cast once in each battle. */
  oncePerBattle?: boolean;
}

const KINDS: SpellKind[] = ['attack', 'save', 'heal', 'ward', 'utility'];
const TARGETS: SpellTarget[] = ['enemy', 'ally', 'self', 'fallen'];
const EFFECTS = ['status', 'disarm', 'push', 'pull', 'cleanse', 'revive', 'summon', 'rubble', 'pierce', 'cooldown'];

export function parseSpell(raw: unknown): SpellDef {
  const s = raw as SpellDef;
  if (!s.id || !KINDS.includes(s.kind)) throw new Error(`Spell ${s.id}: bad kind ${s.kind}`);
  if (!TARGETS.includes(s.target)) throw new Error(`Spell ${s.id}: bad target ${s.target}`);
  if (!(s.range >= 0) || !(s.cooldown >= 0)) throw new Error(`Spell ${s.id}: bad range/cooldown`);
  if (s.kind === 'save' && !s.save) throw new Error(`Spell ${s.id}: save spell without save ability`);
  if ((s.kind === 'heal' || s.kind === 'ward') && !s.amount) throw new Error(`Spell ${s.id}: needs amount`);
  for (const e of s.effects ?? []) if (!EFFECTS.includes(e.type)) throw new Error(`Spell ${s.id}: bad effect ${e.type}`);
  if (!s.pools?.length) throw new Error(`Spell ${s.id}: no pools`);
  if (s.signature && !s.pools.includes('signature')) throw new Error(`Spell ${s.id}: signature spells use the signature pool`);
  if (!s.desc?.en) throw new Error(`Spell ${s.id}: missing desc`);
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

export function spellDesc(id: string, locale: Locale): string {
  const s = spell(id);
  return s.desc[locale] ?? s.desc.en;
}

export const spellCost = (s: SpellDef) => s.cost ?? 'action';

/** Spells this race may come across at random during a run (never signature or enemy spells). */
export function spellPool(race: RaceId): SpellDef[] {
  return Object.values(SPELLS).filter((s) => !s.signature && (s.pools.includes('common') || s.pools.includes(race)));
}

/** Signature spells a character can teach. */
export function signatureSpells(character: string): SpellDef[] {
  return Object.values(SPELLS).filter((s) => s.signature === character);
}
