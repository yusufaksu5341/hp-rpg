import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../../src/combat/encounters';
import { RACES, RACE_ORDER } from '../../src/content/races';
import { STORY_LOCALES, storyFor } from '../../src/content/stories';
import { Rng } from '../../src/core/rng';
import { DEFAULT_LOOK, type RaceId } from '../../src/core/state';
import { StoryRunner } from '../../src/narrative/StoryRunner';
import { EVENTS, chooseEvent, markSeen } from '../../src/run/events';
import { startRun } from '../../src/run/run';
import { recruit } from '../../src/run/party';

const run = (race: RaceId, seed: number, galleons = 50) => ({
  ...startRun({ name: 'Tess', race, look: DEFAULT_LOOK, seed, now: 0 }),
  galleons,
});

/** Play one event to the end, always picking choice `pick`; battles resolve as given. */
function play(locale: 'en' | 'tr', knot: string, race: RaceId, pick: number, seed: number, battle: 'won' | 'lost') {
  const runner = new StoryRunner(storyFor(locale), run(race, seed));
  runner.goTo(knot);
  const battles: string[] = [];
  for (let guard = 0; guard < 40 && !runner.ended; guard++) {
    const beats = runner.next();
    const last = beats.at(-1);
    if (last?.kind === 'battle') {
      battles.push(last.id);
      runner.resumeAfterBattle(battle);
      continue;
    }
    const choices = runner.choices();
    if (choices.length) runner.choose(choices[Math.min(pick, choices.length - 1)]!.index);
  }
  return { runner, battles };
}

const knots = [...EVENTS.map((e) => e.id), ...RACE_ORDER.map((r) => RACES[r].originEvent)];

describe('event content', () => {
  it('ships English and Turkish', () => {
    expect(STORY_LOCALES.sort()).toEqual(['en', 'tr']);
  });

  describe.each(STORY_LOCALES as ('en' | 'tr')[])('%s', (locale) => {
    it.each(knots)('%s finishes on every choice, for every race, and only uses known battles', (knot) => {
      for (const race of RACE_ORDER) {
        for (const pick of [0, 1, 2]) {
          for (const seed of [1, 2]) {
            const { runner, battles } = play(locale, knot, race, pick, seed, seed === 1 ? 'won' : 'lost');
            expect(runner.ended, `${knot}/${race}/${pick}`).toBe(true);
            for (const b of battles) expect(ENCOUNTERS[b], `missing encounter ${b}`).toBeDefined();
          }
        }
      }
    });
  });

  it('English and Turkish offer the same number of choices at the start of every event', () => {
    for (const knot of knots) {
      const counts = (['en', 'tr'] as const).map((l) => {
        const r = new StoryRunner(storyFor(l), run('human_wizard', 1));
        r.goTo(knot);
        r.next();
        return r.choices().length;
      });
      expect(counts[0], knot).toBe(counts[1]);
    }
  });
});

describe('event battles', () => {
  it.each(['travelling_duelist', 'ministry_patrol', 'snatcher_camp'])(
    '%s: winning and losing the fight lead to different outcomes',
    (knot) => {
      for (const locale of ['en', 'tr'] as const) {
        const fightChoice = knot === 'ministry_patrol' ? 2 : 0;
        const won = play(locale, knot, 'human_wizard', fightChoice, 1, 'won').runner.state;
        const lost = play(locale, knot, 'human_wizard', fightChoice, 1, 'lost').runner.state;
        const score = (s: typeof won) => s.spells.length * 1000 + s.galleons + s.hp;
        expect(score(won), `${knot}/${locale}`).toBeGreaterThan(score(lost));
      }
    },
  );
});

describe('companion events', () => {
  const party = (locale: 'en' | 'tr', knot: string, pick: number, battle: 'won' | 'lost', full = false) => {
    const base = run('goblin', 1);
    const state = full ? recruit(recruit(recruit(base, 'sirius'), 'hagrid'), 'lupin') : base;
    const runner = new StoryRunner(storyFor(locale), state);
    runner.goTo(knot);
    for (let guard = 0; guard < 40 && !runner.ended; guard++) {
      const beats = runner.next();
      if (beats.at(-1)?.kind === 'battle') {
        runner.resumeAfterBattle(battle);
        continue;
      }
      const choices = runner.choices();
      if (choices.length) runner.choose(choices[Math.min(pick, choices.length - 1)]!.index);
    }
    return runner.state;
  };

  it.each(['en', 'tr'] as const)('%s: paying for a safe house brings Sirius along for 25 Galleons', (locale) => {
    const s = party(locale, 'sirius_snuffles', 1, 'won');
    expect(s.party.map((c) => c.id)).toEqual(['sirius']);
    expect(s.galleons).toBe(25);
  });

  it.each(['en', 'tr'] as const)('%s: passing the Moody test makes you an Order member, which unlocks Dumbledore', (locale) => {
    const passed = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((seed) => {
      const runner = new StoryRunner(storyFor(locale), run('goblin', seed));
      runner.goTo('order_moody');
      for (let guard = 0; guard < 20 && !runner.ended; guard++) {
        runner.next();
        const choices = runner.choices();
        if (choices.length) runner.choose(choices[0]!.index);
      }
      return runner.state;
    });
    const s = passed.find((x) => x.flags.order_member)!;
    expect(s).toBeDefined();
    // Passing lets Moody join (the first choice after the test).
    expect(s.party.map((c) => c.id)).toEqual(['moody']);
    expect(passed.some((x) => !x.flags.order_member)).toBe(true);
    const rng = new Rng(1);
    const ids = new Set<string>();
    for (let i = 0; i < 200; i++) ids.add(chooseEvent(s, rng, 6)!.id);
    expect(ids.has('dumbledore_hogshead')).toBe(true);
    expect(ids.has('order_moody')).toBe(false);
    const outsider = run('goblin', 1);
    for (let i = 0; i < 200; i++) expect(chooseEvent(outsider, rng, 6)!.id).not.toBe('dumbledore_hogshead');
  });

  it.each(['en', 'tr'] as const)('%s: Lupin teaches the Patronus Charm to those who manage it', (locale) => {
    const learned = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
      const runner = new StoryRunner(storyFor(locale), run('goblin', seed));
      runner.goTo('lupin_patronus');
      runner.next();
      runner.choose(0);
      runner.next();
      return runner.state.spells.includes('patronus');
    });
    expect(learned).toContain(true);
    expect(learned).toContain(false);
  });

  it.each(['en', 'tr'] as const)('%s: beating the guards frees Dobby; losing does not', (locale) => {
    expect(party(locale, 'dobby_carriage', 1, 'won').party.map((c) => c.id)).toEqual(['dobby']);
    expect(party(locale, 'dobby_carriage', 1, 'lost').party).toEqual([]);
  });

  it.each(['en', 'tr'] as const)('%s: with a full party, companion events give something else', (locale) => {
    const dobby = party(locale, 'dobby_carriage', 1, 'won', true);
    expect(dobby.party.map((c) => c.id)).toEqual(['sirius', 'hagrid', 'lupin']);
    expect(dobby.boons.length).toBe(2);
    const giant = party(locale, 'hagrid_forest', 0, 'won', true);
    expect(giant.party).toHaveLength(3);
  });
});

describe('chooseEvent', () => {
  it('respects minRow and never repeats a seen event', () => {
    let state = run('goblin', 3);
    const seen = new Set<string>();
    const rng = new Rng(11);
    const open = EVENTS.filter((e) => !e.requires?.length && (!e.acts || e.acts.includes(1)));
    for (let i = 0; i < open.length; i++) {
      const e = chooseEvent(state, rng, 11)!;
      expect(seen.has(e.id)).toBe(false);
      seen.add(e.id);
      state = markSeen(state, e.id);
    }
    expect(chooseEvent(state, rng, 11)).toBeNull();
    expect(chooseEvent(run('goblin', 3), new Rng(1), 0)).toBeNull();
  });
});

describe('failed checks and honour', () => {
  /** Play a knot, taking the choices at `picks` in order; every check fails (seed found by trying). */
  function walk(locale: 'en' | 'tr', knot: string, picks: number[], state = run('human_wizard', 3)) {
    const runner = new StoryRunner(storyFor(locale), state);
    runner.goTo(knot);
    const beats = [];
    let i = 0;
    for (let guard = 0; guard < 40 && !runner.ended; guard++) {
      const next = runner.next();
      beats.push(...next);
      const last = next.at(-1);
      if (last?.kind === 'battle') {
        runner.resumeAfterBattle('won');
        continue;
      }
      const choices = runner.choices();
      if (choices.length) runner.choose(choices[Math.min(picks[i++] ?? 0, choices.length - 1)]!.index);
    }
    return { runner, beats };
  }

  it.each(['en', 'tr'] as const)('%s: getting caught sneaking past the spiders starts a fight with no spoils', (locale) => {
    for (let seed = 1; seed < 40; seed++) {
      const { runner, beats } = walk(locale, 'aragog_hollow', [1], run('human_wizard', seed, 0));
      const roll = beats.find((b) => b.kind === 'roll');
      if (roll?.kind !== 'roll' || roll.check.outcome === 'success' || roll.check.outcome === 'critical_success') continue;
      expect(beats.some((b) => b.kind === 'battle' && b.id === 'acromantula_brood')).toBe(true);
      expect(runner.state.galleons).toBe(0);
      expect(runner.state.boons).toEqual(run('human_wizard', seed, 0).boons);
      return;
    }
    throw new Error('no failing seed found');
  });

  it.each(['en', 'tr'] as const)('%s: reading the dark book in Borgin and Burkes costs honour; burning it earns some', (locale) => {
    const low = { ...run('human_wizard', 1), honour: 8 };
    const read = walk(locale, 'borgin_spy', [1, 0], low).runner.state;
    expect(read.spells).toContain('avada_kedavra');
    expect(read.honour).toBe(5);
    const burn = walk(locale, 'borgin_spy', [1, 1], low).runner.state;
    expect(burn.honour).toBe(9);
  });

  it('a companion refuses a dishonoured wizard', () => {
    const { runner, beats } = walk('en', 'kingsley_atrium', [0, 0], { ...run('human_wizard', 1), honour: 3 });
    expect(runner.state.party).toEqual([]);
    // Either the check failed, or Kingsley said no: he never joins.
    expect(beats.filter((b) => b.kind === 'reward' && b.reward === 'companion')).toEqual([]);
  });
});
