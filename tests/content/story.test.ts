import { describe, expect, it } from 'vitest';
import storyJson from '../../content/story/en/main.ink';
import { RACES } from '../../src/content/races';
import { createNewGame, type RaceId } from '../../src/core/state';
import { StoryRunner } from '../../src/narrative/StoryRunner';

/** Play a race's origin, always taking choice `pick`, through the battle. */
function playThrough(race: RaceId, pick: number, seed: number, battle: 'won' | 'lost') {
  const state = createNewGame({ name: 'Tess', race, seed, now: 0, ...RACES[race] });
  const runner = new StoryRunner(storyJson, state);
  runner.goTo(RACES[race].startKnot);
  const kinds: string[] = [];
  for (let guard = 0; guard < 50 && !runner.ended; guard++) {
    const beats = runner.next();
    kinds.push(...beats.map((b) => b.kind));
    if (beats.at(-1)?.kind === 'battle') {
      runner.resumeAfterBattle(battle);
      continue;
    }
    const choices = runner.choices();
    if (choices.length) runner.choose(choices[Math.min(pick, choices.length - 1)]!.index);
  }
  return { runner, kinds };
}

describe('chapter one story', () => {
  it.each([
    ['human_wizard', 0],
    ['human_wizard', 1],
    ['goblin', 0],
    ['goblin', 1],
  ] as const)('%s taking option %i reaches the battle and the end', (race, pick) => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { runner, kinds } = playThrough(race, pick, seed, seed % 2 ? 'won' : 'lost');
      expect(runner.ended).toBe(true);
      expect(kinds.filter((k) => k === 'battle')).toHaveLength(1);
    }
  });

  it('the human path with checks rolls three times', () => {
    const { kinds } = playThrough('human_wizard', 0, 7, 'won');
    expect(kinds.filter((k) => k === 'roll')).toHaveLength(3);
  });

  it('every choice check tag uses a known skill', () => {
    for (const race of ['human_wizard', 'goblin'] as const) {
      const state = createNewGame({ name: 'T', race, seed: 1, now: 0, ...RACES[race] });
      const runner = new StoryRunner(storyJson, state);
      runner.goTo(RACES[race].startKnot);
      runner.next();
      expect(() => runner.choices()).not.toThrow();
    }
  });
});
