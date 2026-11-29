import { LEARN_COST, changeHonour } from './honour';
import { BOONS, boon, totalMods } from '../content/boons';
import { chooseBoss } from '../combat/encounters';
import { ITEMS } from '../content/items';
import { RACES } from '../content/races';
import { SPELLS, spellPool, type Rarity, type SpellDef } from '../content/spells';
import { Rng } from '../core/rng';
import {
  abilityModifier,
  changeGalleons,
  changeHp,
  createNewGame,
  type House,
  type Look,
  type GameState,
  type MapNode,
  type RaceId,
} from '../core/state';
import { generateMap, nextNodes } from './map';
import { healParty } from './party';

/** Start a fresh run for a character built in the creator. */
export function startRun(opts: { name: string; race: RaceId; look: Look; seed: number; now: number; house?: House }): GameState {
  const race = RACES[opts.race];
  const rng = new Rng(opts.seed);
  const map = generateMap(rng);
  const boss = chooseBoss(rng, 1);
  const boons = [race.innateBoon, ...(opts.house ? [`house_${opts.house}`] : [])];
  const maxHp = race.baseHp + abilityModifier(race.abilities.con) * 2 + totalMods(boons).maxHp;
  const state = createNewGame({
    name: opts.name,
    race: opts.race,
    seed: opts.seed,
    now: opts.now,
    map,
    abilities: race.abilities,
    proficiencies: race.proficiencies,
    factions: race.factions,
    look: opts.look,
    house: opts.house,
    maxHp,
    galleons: race.galleons,
    spells: race.startingSpells,
    boons,
    boss,
    items: { wiggenweld: 1 },
  });
  return { ...state, rngState: rng.getState() };
}

/** Run a function that needs randomness against the run's saved Rng. */
export function withRng<T>(state: GameState, fn: (rng: Rng) => T): { state: GameState; value: T } {
  const rng = Rng.fromState(state.rngState);
  const value = fn(rng);
  return { state: { ...state, rngState: rng.getState() }, value };
}

export function moveTo(state: GameState, row: number, col: number): GameState {
  if (state.status !== 'active') throw new Error('The run is over');
  if (!nextNodes(state.map, state.position).some((n) => n.row === row && n.col === col)) {
    throw new Error(`Cannot move to ${row},${col}`);
  }
  return { ...state, position: { row, col }, visited: [...(state.visited ?? []), [row, col]] };
}

export function currentNode(state: GameState): MapNode | undefined {
  const p = state.position;
  return p ? state.map.nodes.find((n) => n.row === p.row && n.col === p.col) : undefined;
}

export function gainGalleons(state: GameState, amount: number): GameState {
  const bonus = amount > 0 ? Math.round(amount * totalMods(state.boons).galleonGain) : 0;
  return changeGalleons(state, amount + bonus);
}

export function learnSpell(state: GameState, id: string): GameState {
  if (!SPELLS[id]) throw new Error(`Unknown spell ${id}`);
  if (state.spells.includes(id)) return state;
  const learned = { ...state, spells: [...state.spells, id] };
  // Taking up an Unforgivable Curse stains your name.
  return SPELLS[id]!.unforgivable ? changeHonour(learned, -LEARN_COST) : learned;
}

/** Add (or with a negative count, use up) consumables. */
export function addItem(state: GameState, id: string, count = 1): GameState {
  if (!ITEMS[id]) throw new Error(`Unknown item ${id}`);
  const n = Math.max(0, (state.items?.[id] ?? 0) + count);
  const items = { ...state.items, [id]: n };
  if (n === 0) delete items[id];
  return { ...state, items };
}

/** Drink a potion between fights (only ones that heal work outside battle). */
export function useItemOnMap(state: GameState, id: string): GameState {
  const def = ITEMS[id];
  if (!def || def.battleOnly || !def.heal) throw new Error(`${id} cannot be used here`);
  if ((state.items?.[id] ?? 0) <= 0) throw new Error(`No ${id} left`);
  return changeHp(addItem(state, id, -1), def.heal);
}

export function addBoon(state: GameState, id: string): GameState {
  const b = boon(id);
  if (state.boons.includes(id)) return state;
  const next = { ...state, boons: [...state.boons, id] };
  const hp = b.mods.maxHp ?? 0;
  return hp ? { ...next, maxHp: next.maxHp + hp, hp: next.hp + hp } : next;
}

const RARITY_WEIGHT: Record<Rarity, number> = { common: 6, uncommon: 3, rare: 1 };

/** Up to `n` different spells from the race's pool that the character does not know yet. */
export function spellChoices(state: GameState, rng: Rng, n = 3): SpellDef[] {
  const pool = spellPool(state.player.race).filter((s) => !state.spells.includes(s.id));
  const picks: SpellDef[] = [];
  while (picks.length < n && pool.length > 0) {
    const total = pool.reduce((sum, s) => sum + RARITY_WEIGHT[s.rarity], 0);
    let roll = rng.int(1, total);
    const idx = pool.findIndex((s) => (roll -= RARITY_WEIGHT[s.rarity]) <= 0);
    picks.push(...pool.splice(idx, 1));
  }
  return picks;
}

/** A random boon the character does not have (innate ones are never offered). */
export function randomBoon(state: GameState, rng: Rng): string | null {
  const options = Object.values(BOONS).filter((b) => !b.innate && !state.boons.includes(b.id));
  return options.length ? options[rng.int(0, options.length - 1)]!.id : null;
}

export const REST_HEAL = 0.3;
/** In the second war, with Dementors everywhere, nobody sleeps well. */
export const REST_HEAL_LATE = 0.2;

const late = (state: GameState) => (state.act ?? 1) >= 2;

/** Rest heals the player and every companion by 30% of their max health (20% in act two). */
export function restHeal(state: GameState): GameState {
  const share = late(state) ? REST_HEAL_LATE : REST_HEAL;
  return healParty(changeHp(state, Math.ceil(state.maxHp * share)), share);
}

export function battleGold(rng: Rng, kind: 'battle' | 'elite' | 'boss'): number {
  return kind === 'boss' ? 60 : kind === 'elite' ? rng.int(25, 35) : rng.int(10, 20);
}

const SPELL_PRICE: Record<Rarity, number> = { common: 45, uncommon: 70, rare: 110 };
export const BOON_PRICE = 120;

/**
 * Shop price: boons give discounts, Charisma haggles (5% per modifier point,
 * either way), and Prophet news can push prices up or down.
 */
export function price(state: GameState, base: number): number {
  const cha = abilityModifier(state.player.abilities.cha);
  const news = Number(state.flags?.prophet_prices ?? 0);
  // Wartime: everything costs a fifth more in act two.
  const war = late(state) ? 1.2 : 1;
  return Math.max(1, Math.round(base * (1 - totalMods(state.boons).shopDiscount) * (1 - 0.05 * cha) * (1 + news / 100) * war));
}

export function spellPrice(state: GameState, s: SpellDef): number {
  return price(state, SPELL_PRICE[s.rarity]);
}

/** Apply a finished battle: carry the player's HP over and trigger after-battle boons. */
export function afterBattle(state: GameState, playerHp: number): GameState {
  const hp = Math.max(0, Math.min(state.maxHp, playerHp));
  let next: GameState = { ...state, hp, status: hp === 0 ? 'dead' : state.status };
  // Catching your breath after a win: 15% of max health (8% in act two), plus boons.
  const breath = late(state) ? 0.08 : 0.15;
  if (next.status === 'active') next = changeHp(next, Math.ceil(next.maxHp * breath) + totalMods(state.boons).healAfterBattle);
  return next;
}

export function finishRun(state: GameState, status: 'won' | 'dead'): GameState {
  return { ...state, status };
}
