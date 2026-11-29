import { totalMods } from '../content/boons';
import { companion } from '../content/companions';
import { RACES } from '../content/races';
import { SPELLS } from '../content/spells';
import type { Rng } from '../core/rng';
import { ABILITY_IDS, abilityModifier, proficiencyBonus, type GameState, type Look } from '../core/state';
import type { Locale } from '../i18n/i18n';
import { companionUnitId } from '../run/party';
import { createBattle, type BattleState, type UnitSpec } from './battle';

type LocalName = Partial<Record<Locale, string>> & { en: string };

export type EncounterTier = 'battle' | 'elite' | 'boss' | 'event';

interface UnitData extends Omit<UnitSpec, 'name' | 'side'> {
  name: LocalName;
  /** Full-body look for people and humanoid creatures. */
  look?: Look;
  /** Icon in public/assets/icons for creatures with no body sprite (acromantulas). */
  icon?: string;
}

export interface EncounterDef {
  id: string;
  tier: EncounterTier;
  minRow: number;
  width: number;
  height: number;
  blocked: [number, number][];
  playerStart: [number, number];
  enemies: UnitData[];
  /** Signature spells you can learn by beating this foe. */
  teaches?: string[];
  /** Acts this fight can turn up in (both when omitted), so the story stays in order. */
  acts?: number[];
  /** Bosses: the spell they are weak to, which the Daily Prophet can reveal. */
  weakness?: string;
  /** Bosses: the Daily Prophet story that hints at them. */
  prophet?: { headline: LocalName; body: LocalName };
}

/** Flag set when the Prophet has told the player about this boss. */
export const knowsBossFlag = (id: string) => `knows_boss:${id}`;

/** Enemies in act 2 are a little tougher than the same foes in act 1; most of the extra danger is in how they fight. */
export function actScale(act: number): { hp: number; damage: number } {
  return act >= 2 ? { hp: 1.15, damage: 1 } : { hp: 1, damage: 0 };
}

/** Round on which act-two reinforcements Apparate in. */
export const REINFORCE_ROUND = 2;

/** "1d6+1" plus 1 is "1d6+2". */
export function addToDice(notation: string, n: number): string {
  const m = /^(\d*d\d+)([+-]\d+)?$/.exec(notation.replace(/\s+/g, ''));
  if (!m || n === 0) return notation;
  const total = Number(m[2] ?? 0) + n;
  return total === 0 ? m[1]! : `${m[1]}${total > 0 ? '+' : ''}${total}`;
}

function hashId(id: string): number {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** People carry wands; Inferi, wolves and spiders do not. */
const wizard = (u: UnitData) => !!u.spells?.length && u.look?.body !== 'zombie' && u.look?.head !== 'wolf';

/** Battle stats for the player, from abilities, race, run HP, spells and boons. */
export function playerUnit(state: GameState, x: number, y: number): UnitSpec & { avatarSeed?: string } {
  const c = state.player;
  const race = RACES[c.race];
  const mods = totalMods(state.boons);
  const dex = abilityModifier(c.abilities.dex);
  const power = abilityModifier(c.abilities[race.attack.ability]);
  const str = abilityModifier(c.abilities.str);
  const wis = abilityModifier(c.abilities.wis);
  // Melee fighters add Strength to their blows unless they already strike with it.
  const brawn = race.attack.range === 1 && race.attack.ability !== 'str' ? Math.max(0, str) : 0;
  const strikeBonus = power + brawn;
  const prof = proficiencyBonus(c.level);
  return {
    id: 'player',
    name: c.name,
    side: 'player',
    x,
    y,
    maxHp: state.maxHp,
    hp: state.hp,
    ac: 11 + dex + mods.ac,
    move: (dex >= 2 ? 4 : 3) + mods.move,
    attackBonus: prof + power,
    damage: strikeBonus === 0 ? race.attack.damage : `${race.attack.damage}${strikeBonus > 0 ? '+' : ''}${strikeBonus}`,
    range: race.attack.range,
    spells: [...state.spells],
    spellAttack: prof + power + mods.spellAttack,
    saveDc: 8 + prof + power,
    // Wisdom steadies the will: +1 willpower when wise, -1 when not.
    willpower: 3 + Math.sign(wis),
    saves: Object.fromEntries(ABILITY_IDS.map((a) => [a, abilityModifier(c.abilities[a])])),
    // Spells hit harder with a stronger casting ability.
    mods: { damage: mods.damage + Math.max(0, power), range: mods.range, cooldown: mods.cooldown, enemyAttack: mods.enemyAttack },
    look: c.look,
    size: RACES[c.race].size,
  };
}

/** Free tiles around the player's start, nearest first, for companions to stand on. */
function startTiles(def: EncounterDef): [number, number][] {
  const [px, py] = def.playerStart;
  const taken = new Set([...def.blocked.map(([x, y]) => `${x},${y}`), ...def.enemies.map((u) => `${u.x},${u.y}`), `${px},${py}`]);
  const out: [number, number][] = [];
  for (let d = 1; d <= 3; d++) {
    for (const [dx, dy] of [[0, -d], [0, d], [-d, 0], [-d, -d], [-d, d], [d, 0]] as const) {
      const x = px + dx;
      const y = py + dy;
      if (x < 0 || y < 0 || x >= def.width || y >= def.height || taken.has(`${x},${y}`)) continue;
      taken.add(`${x},${y}`);
      out.push([x, y]);
    }
  }
  return out;
}

export function buildBattle(def: EncounterDef, state: GameState, locale: Locale): BattleState {
  const name = (n: LocalName) => n[locale] ?? n.en;
  const [px, py] = def.playerStart;
  const tiles = startTiles(def);
  const allies: UnitSpec[] = state.party.map((c, i) => {
    const d = companion(c.id);
    const [x, y] = tiles[i]!;
    return {
      id: companionUnitId(c.id),
      name: name(d.name),
      side: 'player',
      x,
      y,
      maxHp: c.maxHp,
      hp: c.hp,
      ac: d.ac,
      move: d.move,
      attackBonus: d.attackBonus,
      damage: d.damage,
      range: d.range,
      spells: [...d.spells],
      spellAttack: d.spellAttack,
      saveDc: d.saveDc,
      saves: d.saves,
      willpower: 2,
      look: d.look,
      size: d.size,
    };
  });
  // Act-two bosses face a levelled-up party, so they get more health than their act-one peers.
  const act = state.act ?? 1;
  const late = act >= 2;
  const scale = actScale(act);
  // Read about this boss in the Prophet? Then its weakness hurts it twice as much.
  const exposed = def.weakness && state.flags[knowsBossFlag(def.id)] ? def.weakness : null;
  const toSpec = (u: UnitData, id = u.id, at?: [number, number]): UnitSpec => ({
    ...u,
    id,
    x: at?.[0] ?? u.x,
    y: at?.[1] ?? u.y,
    name: name(u.name),
    side: 'enemy' as const,
    maxHp: Math.round(u.maxHp * scale.hp),
    damage: addToDice(u.damage, scale.damage),
    mods: { ...u.mods, damage: (u.mods?.damage ?? 0) + scale.damage },
    weakTo: exposed ? { ...u.weakTo, [exposed]: Math.max(2, u.weakTo?.[exposed] ?? 1) } : u.weakTo,
    // The second war: foes fight smarter, and wand-users keep a Shield Charm ready.
    ...(late ? { cunning: true } : {}),
    ...(late && wizard(u) && !u.spells!.includes('protego') ? { spells: [...u.spells!, 'protego'] } : {}),
  });
  const [lead, ...rest] = def.enemies;
  // Reinforcements and a boss's summoned help are its humblest follower, never another named villain.
  const grunt = [...rest].sort((a, b) => a.maxHp - b.maxHp)[0] ?? lead!;
  const enemies: UnitSpec[] = def.enemies.map((u) => toSpec(u));
  // The villain a boss fight is named after is too strong for Avada Kedavra to finish at once.
  if (def.tier === 'boss') enemies[0] = { ...enemies[0]!, boss: true };
  // Act two: they travel in bigger groups. Ordinary fights start with one more follower.
  if (late && def.tier === 'battle') {
    const taken = new Set([...def.blocked, ...def.enemies.map((u) => [u.x, u.y] as [number, number]), def.playerStart].map(([x, y]) => `${x},${y}`));
    const spot = [def.width - 1, def.width - 2].flatMap((x) => Array.from({ length: def.height }, (_, y) => [x, y] as [number, number])).find(([x, y]) => !taken.has(`${x},${y}`));
    if (spot) enemies.push(toSpec(grunt, `${grunt.id}_extra`, spot));
  }
  if (late && def.tier === 'boss') {
    // At half health the boss calls two more of its followers to its side.
    enemies[0] = {
      ...enemies[0]!,
      phaseAdds: [toSpec(grunt, `${grunt.id}_phase_a`, [lead!.x - 1, lead!.y - 1]), toSpec(grunt, `${grunt.id}_phase_b`, [lead!.x - 1, lead!.y + 1])],
    };
  }
  // Act two: help is always on its way for them. Elites get two, bosses one more on top of their second phase.
  const reinforce = (n: number, round: number) =>
    Array.from({ length: n }, (_, i) => toSpec(grunt, `${grunt.id}_reinforcement_${round}_${i}`, [def.width - 1, (grunt.y + i * 2) % def.height]));
  const reinforcements = !late
    ? []
    : def.tier === 'boss'
      ? [{ round: REINFORCE_ROUND + 1, units: reinforce(1, REINFORCE_ROUND + 1) }]
      : [{ round: REINFORCE_ROUND, units: reinforce(def.tier === 'elite' ? 2 : 1, REINFORCE_ROUND) }];
  return createBattle({
    width: def.width,
    height: def.height,
    blocked: def.blocked,
    units: [playerUnit(state, px, py), ...allies, ...enemies],
    items: state.items,
    reinforcements,
    // Initiative is rolled from the run's dice without advancing them.
    seed: (state.rngState ^ hashId(def.id)) >>> 0,
    ...(late ? { gloom: true, enemyFirst: true } : {}),
    ...(late && def.tier === 'boss' ? { hazard: 2 } : {}),
  });
}

export function parseEncounter(raw: unknown): EncounterDef {
  const e = raw as EncounterDef;
  if (!['battle', 'elite', 'boss', 'event'].includes(e.tier)) throw new Error(`Encounter ${e.id}: bad tier`);
  if (!e.enemies?.length) throw new Error(`Encounter ${e.id}: no enemies`);
  for (const u of e.enemies) {
    for (const s of u.spells ?? []) if (!SPELLS[s]) throw new Error(`Encounter ${e.id}: unknown spell ${s}`);
    if (!u.icon && !u.look) throw new Error(`Encounter ${e.id}: ${u.id} has no look`);
  }
  for (const s of e.teaches ?? []) if (!SPELLS[s]) throw new Error(`Encounter ${e.id}: teaches unknown spell ${s}`);
  if (e.weakness && !SPELLS[e.weakness]) throw new Error(`Encounter ${e.id}: unknown weakness ${e.weakness}`);
  if (e.tier === 'boss' && (!e.acts?.length || !e.weakness || !e.prophet)) throw new Error(`Encounter ${e.id}: bosses need acts, a weakness and a Prophet story`);
  return e;
}

const modules = import.meta.glob<{ default: unknown }>('../../content/encounters/*.json', { eager: true });

export const ENCOUNTERS: Record<string, EncounterDef> = Object.fromEntries(
  Object.values(modules).map((m) => {
    const e = parseEncounter(m.default);
    return [e.id, e];
  }),
);

const inAct = (e: EncounterDef, act: number) => !e.acts || e.acts.includes(act);

/** Random encounter of a tier that may appear on this row of this act. */
export function chooseEncounter(rng: Rng, tier: Exclude<EncounterTier, 'event'>, row: number, act = 1): EncounterDef {
  const options = Object.values(ENCOUNTERS)
    .filter((e) => e.tier === tier && row >= e.minRow && inAct(e, act))
    .sort((a, b) => a.id.localeCompare(b.id));
  if (options.length === 0) throw new Error(`No ${tier} encounter for row ${row}`);
  return options[rng.int(0, options.length - 1)]!;
}

/** The boss waiting at the end of an act, picked from that act's pool when the act starts. */
export function chooseBoss(rng: Rng, act: number): string {
  return chooseEncounter(rng, 'boss', 0, act).id;
}
