import { STATUS_VALUE, enemyTurn } from '../../src/combat/ai';
import { ENCOUNTERS, buildBattle } from '../../src/combat/encounters';
import { alive, currentUnit, type BattleState, type CastOutcome } from '../../src/combat/battle';
import { RACES, RACE_ORDER } from '../../src/content/races';
import { storyFor } from '../../src/content/stories';
import { Rng } from '../../src/core/rng';
import { DEFAULT_LOOK, type GameState, type RaceId } from '../../src/core/state';
import { StoryRunner } from '../../src/narrative/StoryRunner';
import { claimReward, enterNode, finishBattle, leaveStep, restChoice, shopBuy, shopPrice, startOrigin } from '../../src/run/flow';
import { nextNodes } from '../../src/run/map';
import { applyBattleHp } from '../../src/run/party';
import { claimLevelUp } from '../../src/run/progress';
import { startRun, useItemOnMap } from '../../src/run/run';

export interface RunReport {
  race: RaceId;
  seed: number;
  status: GameState['status'];
  floor: number;
  battles: number;
  longestBattle: number;
  stuck: boolean;
  spells: number;
  party: number;
  level?: number;
  act?: number;
  /** The fight or event that ended a lost run. */
  diedAt?: string;
  error?: string;
}

/** Party spell use across every simulated battle: casts and the value they produced. */
export const spellStats = new Map<string, { casts: number; value: number }>();

/** What a cast was worth: damage and healing done, plus the AI's value for each condition it put on someone. */
function castValue(s: BattleState, o: CastOutcome): number {
  const side = s.units.find((u) => u.id === o.casterId)!.side;
  let v = o.stray ? -o.stray.damage : 0;
  for (const h of o.hits) {
    // Hurting or jinxing your own side counts against the spell.
    const sign = s.units.find((u) => u.id === h.unitId)?.side === side ? -1 : 1;
    v += sign * h.damage + h.healed + h.shield / 2;
    for (const st of h.statuses) v += sign * (STATUS_VALUE[st] ?? 1);
  }
  return v;
}

/** Fight a battle with both sides played by the same AI. Returns the final state and how many turns it took. */
export function autoBattle(b: BattleState, rng: Rng, cap = 400): { state: BattleState; turns: number } {
  let s = b;
  let turns = 0;
  while (!s.result && turns < cap) {
    const r = enemyTurn(s, rng);
    for (const e of r.events) {
      if (e.type !== 'cast' || s.units.find((u) => u.id === e.outcome.casterId)?.side !== 'player') continue;
      const row = spellStats.get(e.outcome.spellId) ?? { casts: 0, value: 0 };
      spellStats.set(e.outcome.spellId, { casts: row.casts + 1, value: row.value + castValue(s, e.outcome) });
    }
    s = r.state;
    turns++;
  }
  return { state: s, turns };
}

function hpMap(s: BattleState): Record<string, number> {
  return Object.fromEntries(s.units.filter((u) => u.side === 'player').map((u) => [u.id, u.hp]));
}

/** Play one whole run with simple, sensible choices. */
export function simulateRun(race: RaceId, seed: number, locale: 'en' | 'tr' = 'en'): RunReport {
  const rng = new Rng(seed * 7919 + 13);
  let state = startOrigin(startRun({ name: 'Sim', race, look: DEFAULT_LOOK, seed, now: 0 }));
  const report: RunReport = { race, seed, status: 'active', floor: 0, battles: 0, longestBattle: 0, stuck: false, spells: 0, party: 0 };
  try {
    for (let step = 0; step < 500 && state.status === 'active'; step++) {
      const p = state.pending;
      if (!p) {
        const options = nextNodes(state.map, state.position);
        if (options.length === 0) throw new Error('No road onward');
        const pick = options[rng.int(0, options.length - 1)]!;
        state = enterNode(state, pick.row, pick.col);
        continue;
      }
      if (p.type === 'battle') {
        const b = buildBattle(ENCOUNTERS[p.encounterId]!, state, locale);
        const { state: done, turns } = autoBattle(b, Rng.fromState(state.rngState));
        report.battles++;
        report.longestBattle = Math.max(report.longestBattle, turns);
        if (!done.result) {
          report.stuck = true;
          throw new Error(`Battle ${p.encounterId} did not finish in ${turns} turns`);
        }
        if (done.result === 'lost') report.diedAt = p.encounterId;
        state = finishBattle(state, done.result, hpMap(done), done.items, done.dishonour ?? 0);
        // Drink a potion on the road when badly hurt.
        if (state.status === 'active' && state.hp < state.maxHp * 0.4 && (state.items.wiggenweld ?? 0) > 0) state = useItemOnMap(state, 'wiggenweld');
      } else if (p.type === 'reward') {
        state = claimReward(state, p.spells[0] ?? null);
      } else if (p.type === 'rest') {
        state = state.hp < state.maxHp * 0.6 || p.spells.length === 0 ? restChoice(state, 'heal') : restChoice(state, { spell: p.spells[0]! });
      } else if (p.type === 'shop') {
        const potion = (p.items ?? []).find((i) => i === 'wiggenweld' || i === 'dittany');
        if (potion && state.galleons >= shopPrice(state, { item: potion })) state = shopBuy(state, { item: potion });
        const spell = p.spells.find((s) => !p.sold.includes(s) && state.galleons >= shopPrice(state, { spell: s }));
        if (spell) state = shopBuy(state, { spell });
        state = leaveStep(state);
      } else if (p.type === 'levelup') {
        // Raise the ability the race casts or strikes with, every other level Constitution.
        const main = RACES[state.player.race].attack.ability;
        state = claimLevelUp(state, p.level % 2 === 0 ? main : 'con');
      } else if (p.type === 'treasure') {
        state = leaveStep(state);
      } else if (p.type === 'event') {
        const runner = new StoryRunner(storyFor(locale), state);
        runner.goTo(p.eventId);
        for (let guard = 0; guard < 60 && !runner.ended; guard++) {
          const beats = runner.next();
          const last = beats.at(-1);
          if (last?.kind === 'battle') {
            const b = buildBattle(ENCOUNTERS[last.id]!, runner.state, locale);
            const { state: done } = autoBattle(b, Rng.fromState(runner.state.rngState));
            if (!done.result) throw new Error(`Event battle ${last.id} stuck`);
            const { state: withParty } = applyBattleHp(runner.state, hpMap(done));
            runner.setState({ ...withParty, hp: done.result === 'lost' ? 1 : (hpMap(done).player ?? withParty.hp) });
            runner.resumeAfterBattle(done.result);
            continue;
          }
          const choices = runner.choices();
          if (choices.length) runner.choose(choices[rng.int(0, choices.length - 1)]!.index);
          else if (!runner.ended && beats.length === 0) throw new Error(`Event ${p.eventId} stuck`);
        }
        if (!runner.ended) throw new Error(`Event ${p.eventId} never ended`);
        state = runner.state.status === 'active' ? leaveStep(runner.state) : runner.state;
      }
    }
  } catch (e) {
    report.error = String(e);
  }
  report.status = state.status;
  report.floor = ((state.act ?? 1) - 1) * state.map.rows + (state.position?.row ?? -1) + 1;
  report.level = state.player.level;
  report.act = state.act ?? 1;
  report.spells = state.spells.length;
  report.party = state.party.length;
  return report;
}

export function simulateMany(runsPerRace: number): RunReport[] {
  const out: RunReport[] = [];
  for (const race of RACE_ORDER) for (let seed = 1; seed <= runsPerRace; seed++) out.push(simulateRun(race, seed, seed % 2 ? 'en' : 'tr'));
  return out;
}

export { alive, currentUnit };
