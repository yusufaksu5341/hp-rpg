import { settleHonour } from './honour';
import { chance } from '../combat/effects';
import { ENCOUNTERS, chooseEncounter } from '../combat/encounters';
import { ITEMS, item } from '../content/items';
import { RACES } from '../content/races';
import { spell } from '../content/spells';
import type { Rng } from '../core/rng';
import { changeGalleons, type GameState, type Pending } from '../core/state';
import { chooseEvent, markSeen } from './events';
import { nodeAt } from './map';
import { applyBattleHp } from './party';
import { XP_FOR, finishAct, gainXp, offerLevelUp } from './progress';
import {
  BOON_PRICE,
  addBoon,
  addItem,
  afterBattle,
  battleGold,
  gainGalleons,
  learnSpell,
  moveTo,
  price,
  randomBoon,
  restHeal,
  spellChoices,
  spellPrice,
  withRng,
} from './run';

/** The race's opening event, played right after character creation. */
export function startOrigin(state: GameState): GameState {
  return { ...state, pending: { type: 'event', eventId: RACES[state.player.race].originEvent, origin: true } };
}

/** Step onto a map node and roll what happens there. */
export function enterNode(state: GameState, row: number, col: number): GameState {
  if (state.pending) throw new Error('Finish the current step first');
  const moved = moveTo(state, row, col);
  const node = nodeAt(moved.map, row, col)!;
  const { state: s, value: pending } = withRng(moved, (rng): Pending => {
    switch (node.kind) {
      case 'boss':
        return { type: 'battle', tier: 'boss', encounterId: moved.boss };
      case 'battle':
      case 'elite':
        return { type: 'battle', tier: node.kind, encounterId: chooseEncounter(rng, node.kind, row, moved.act).id };
      case 'event': {
        const e = chooseEvent(moved, rng, row);
        return e
          ? { type: 'event', eventId: e.id }
          : { type: 'battle', tier: 'battle', encounterId: chooseEncounter(rng, 'battle', row, moved.act).id };
      }
      case 'rest':
        return { type: 'rest', spells: spellChoices(moved, rng, 2).map((x) => x.id) };
      case 'shop':
        return {
          type: 'shop',
          spells: spellChoices(moved, rng, 2).map((x) => x.id),
          boon: randomBoon(moved, rng),
          items: shopItems(rng),
          sold: [],
        };
      case 'treasure':
        return { type: 'treasure', boon: randomBoon(moved, rng) };
    }
  });
  const marked = pending.type === 'event' ? markSeen(s, pending.eventId) : s;
  return { ...marked, pending };
}

/** Chance an ordinary fight leaves spellbooks behind; elites and bosses always do. */
export const SPELLBOOK_CHANCE = 0.25;

/** Spells to choose from after a win: most ordinary fights leave none. */
function spellBooks(state: GameState, rng: Rng, tier: 'battle' | 'elite' | 'boss') {
  if (tier === 'boss') return spellChoices(state, rng, 3);
  if (tier === 'elite') return spellChoices(state, rng, 2);
  return chance(rng, SPELLBOOK_CHANCE) ? spellChoices(state, rng, 2) : [];
}

/**
 * Apply a battle result from a map node. `hp` maps battle unit ids
 * ('player', 'companion:<id>') to HP left. Wins lead to a reward screen.
 */
export function finishBattle(
  state: GameState,
  result: 'won' | 'lost',
  hp: Record<string, number>,
  items?: Record<string, number>,
  dishonour = 0,
): GameState {
  const p = state.pending;
  if (p?.type !== 'battle') throw new Error('No battle in progress');
  if (result === 'lost') return { ...state, hp: 0, status: 'dead', pending: undefined };
  const { state: withParty, fallen } = applyBattleHp(state, hp);
  const { state: settled, left } = settleHonour(withParty, dishonour);
  const after = gainXp(afterBattle({ ...settled, items: items ?? settled.items }, hp.player ?? state.hp), XP_FOR[p.tier]);
  const { state: s, value } = withRng(after, (rng) => ({
    gold: battleGold(rng, p.tier),
    // Named foes teach their own spell; every win also leaves spellbooks to pick from.
    spells: [
      ...(ENCOUNTERS[p.encounterId]?.teaches ?? []).filter((id) => !after.spells.includes(id)),
      ...spellBooks(after, rng, p.tier).map((x) => x.id),
    ],
    boon: p.tier === 'battle' ? null : randomBoon(after, rng),
  }));
  return { ...s, pending: { type: 'reward', tier: p.tier, ...value, fallen, ...(left.length ? { left } : {}) } };
}

/** Take the reward: gold always, the chosen spell (or none), and the boon if there is one. */
export function claimReward(state: GameState, spellId: string | null): GameState {
  const p = state.pending;
  if (p?.type !== 'reward') throw new Error('No reward to claim');
  if (spellId && !p.spells.includes(spellId)) throw new Error(`${spellId} was not offered`);
  let s = gainGalleons(state, p.gold);
  if (spellId) s = learnSpell(s, spellId);
  if (p.boon) s = addBoon(s, p.boon);
  s = { ...s, pending: undefined };
  if (p.tier === 'boss') s = finishAct(s);
  return offerLevelUp(s);
}

export function restChoice(state: GameState, choice: 'heal' | { spell: string }): GameState {
  const p = state.pending;
  if (p?.type !== 'rest') throw new Error('Not resting');
  if (choice === 'heal') return { ...restHeal(state), pending: undefined };
  if (!p.spells.includes(choice.spell)) throw new Error(`${choice.spell} was not offered`);
  return { ...learnSpell(state, choice.spell), pending: undefined };
}

export type ShopItem = { spell: string } | { boon: string } | { item: string };

/** Two different consumables for a shop's shelf. */
function shopItems(rng: Rng): string[] {
  const ids = Object.keys(ITEMS).sort();
  const first = ids[rng.int(0, ids.length - 1)]!;
  const rest = ids.filter((i) => i !== first);
  return [first, rest[rng.int(0, rest.length - 1)]!];
}

export function shopPrice(state: GameState, it: ShopItem): number {
  if ('item' in it) return price(state, item(it.item).price);
  if ('spell' in it) return spellPrice(state, spell(it.spell));
  return price(state, BOON_PRICE);
}

export function shopBuy(state: GameState, it: ShopItem): GameState {
  const p = state.pending;
  if (p?.type !== 'shop') throw new Error('Not in a shop');
  const cost = shopPrice(state, it);
  if (state.galleons < cost) throw new Error('Not enough Galleons');
  if ('item' in it) {
    if (!(p.items ?? []).includes(it.item)) throw new Error('Not for sale');
    // Potions and powders can be bought again and again.
    return { ...addItem(changeGalleons(state, -cost), it.item, 1), pending: p };
  }
  const key = 'spell' in it ? it.spell : it.boon;
  if (p.sold.includes(key)) throw new Error('Already sold');
  if ('spell' in it && !p.spells.includes(it.spell)) throw new Error('Not for sale');
  if ('boon' in it && p.boon !== it.boon) throw new Error('Not for sale');
  let s = changeGalleons(state, -cost);
  s = 'spell' in it ? learnSpell(s, it.spell) : addBoon(s, it.boon);
  return { ...s, pending: { ...p, sold: [...p.sold, key] } };
}

/** Leave the current rest, shop, treasure or event and go back to the map. */
export function leaveStep(state: GameState): GameState {
  const p = state.pending;
  if (p?.type === 'treasure' && p.boon) return { ...addBoon(state, p.boon), pending: undefined };
  return { ...state, pending: undefined, storyState: undefined };
}
