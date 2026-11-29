import rawSpells from '../../content/spells.json';
import type { StatusId } from '../combat/types';
import type { AbilityId, RaceId } from '../core/state';
import type { Locale } from '../i18n/i18n';

export type SpellKind = 'attack' | 'save' | 'heal' | 'ward' | 'utility';
export type Rarity = 'common' | 'uncommon' | 'rare';
/** 'self' spells target the caster; 'fallen' targets a downed ally. */
export type SpellTarget = 'enemy' | 'ally' | 'self' | 'fallen' | 'any';
/**
 * Effects can be limited to some targets: allies or enemies (for 'any' spells),
 * units weak to the spell (spiders, Dementors), creatures of fear (anything with
 * an aura), big ones (giants, bosses) and their opposites.
 */
export type When = 'ally' | 'enemy' | 'weak' | 'notWeak' | 'fearsome' | 'notFearsome' | 'big';

/** One rule a spell applies to whoever it hits. Run by src/combat/effects.ts. */
export type Effect = (
  | { type: 'status'; status: StatusId; turns: number; chance?: number; twoForBig?: boolean }
  | { type: 'disarm'; chance: number; distance: number; helpless?: number }
  | { type: 'push'; tiles: number; slam?: number }
  | { type: 'pull'; tiles: number }
  | { type: 'cleanse'; statuses: StatusId[] | 'harmful' }
  | { type: 'revive'; hp: number }
  | { type: 'summon'; unit: 'snake'; turns: number }
  | { type: 'rubble'; damage: number }
  | { type: 'pierce' }
  | { type: 'cooldown'; turns: number }
  /** Avada Kedavra: anyone but a boss dies; a boss loses this share of its maximum health. */
  | { type: 'kill'; bossFraction: number }
  /** Friends of the caster around the caster or the target get a status or lose some. */
  | { type: 'allies'; around: 'caster' | 'target'; radius: number; status?: StatusId; turns?: number; cleanse?: StatusId[] }
  /** Lumos: every hidden foe within the spell's range of the caster is seen. */
  | { type: 'reveal' }
  /** Reducto: a rock next to the target is blown apart and the debris hurts. */
  | { type: 'shatter'; damage: number }
  /** Expulso: everyone next to the target is thrown this far away from it. */
  | { type: 'burst'; tiles: number }
  /** Oppugno: the caster's foes next to the target take this much. */
  | { type: 'splash'; damage: number }
  /** Accio: a wand lying on the ground flies to the caster instead. */
  | { type: 'snatch' }
  /** Dolohov: maximum health drops for the rest of the battle. */
  | { type: 'sap'; amount: number }
) & { when?: When };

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
  /** Also hits everyone (friend or foe) within this many tiles of the target; 'line' hits the straight line from the caster. */
  area?: number | 'line';
  /** Episkey: only mends up to half of maximum health. */
  healCap?: 'half';
  /** Works without a wand: while disarmed or silenced too (house-elf magic). */
  wandless?: boolean;
  /** Damage only lands on these targets (the Patronus harms nothing but Dementors). */
  damageWhen?: When;
  /** Confringo: a miss bounces into someone near the caster. */
  ricochet?: boolean;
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
const TARGETS: SpellTarget[] = ['enemy', 'ally', 'self', 'fallen', 'any'];
const EFFECTS = [
  'status', 'disarm', 'push', 'pull', 'cleanse', 'revive', 'summon', 'rubble', 'pierce', 'cooldown',
  'kill', 'allies', 'reveal', 'shatter', 'burst', 'splash', 'snatch', 'sap',
];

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
