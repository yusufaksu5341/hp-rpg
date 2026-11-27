import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../../src/combat/encounters';
import { RACES, RACE_ORDER } from '../../src/content/races';
import { STORY_LOCALES, storyFor } from '../../src/content/stories';
import { Rng } from '../../src/core/rng';
import { DEFAULT_AVATAR, type RaceId } from '../../src/core/state';
import { StoryRunner } from '../../src/narrative/StoryRunner';
import { EVENTS, chooseEvent, markSeen } from '../../src/run/events';
import { startRun } from '../../src/run/run';
import { recruit } from '../../src/run/party';

const run = (race: RaceId, seed: number, galleons = 50) => ({
  ...startRun({ name: 'Tess', race, avatar: DEFAULT_AVATAR, seed, now: 0 }),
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
    const state = full ? recruit(recruit(base, 'tamsin'), 'brann') : base;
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

  it.each(['en', 'tr'] as const)('%s: hiring Tamsin adds her for 20 Galleons', (locale) => {
    const s = party(locale, 'tamsin_crossroads', 0, 'won');
    expect(s.party.map((c) => c.id)).toEqual(['tamsin']);
    expect(s.galleons).toBe(30);
  });

  it.each(['en', 'tr'] as const)('%s: winning the fight frees Pip; losing does not', (locale) => {
    expect(party(locale, 'chained_elf', 1, 'won').party.map((c) => c.id)).toEqual(['pip']);
    expect(party(locale, 'chained_elf', 1, 'lost').party).toEqual([]);
  });

  it.each(['en', 'tr'] as const)('%s: with a full party, companion events give something else', (locale) => {
    const pip = party(locale, 'chained_elf', 1, 'won', true);
    expect(pip.party.map((c) => c.id)).toEqual(['tamsin', 'brann']);
    expect(pip.boons.length).toBe(2);
    const giant = party(locale, 'lost_giant', 0, 'won', true);
    expect(giant.party).toHaveLength(2);
  });
});

describe('chooseEvent', () => {
  it('respects minRow and never repeats a seen event', () => {
    let state = run('goblin', 3);
    const seen = new Set<string>();
    const rng = new Rng(11);
    for (let i = 0; i < EVENTS.length; i++) {
      const e = chooseEvent(state, rng, 11)!;
      expect(seen.has(e.id)).toBe(false);
      seen.add(e.id);
      state = markSeen(state, e.id);
    }
    expect(chooseEvent(state, rng, 11)).toBeNull();
    expect(chooseEvent(run('goblin', 3), new Rng(1), 0)).toBeNull();
  });
});
