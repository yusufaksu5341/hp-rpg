import { describe, expect, it } from 'vitest';
import storyJson from '../fixtures/test.ink';
import { StoryRunner } from '../../src/narrative/StoryRunner';
import { Rng } from '../../src/core/rng';
import { newGame } from '../helpers';

function setup(race: 'goblin' | 'human_wizard' = 'goblin', seed = 3) {
  const state = newGame({ name: 'Grak', race, seed, now: 0, galleons: 10 });
  return new StoryRunner(storyJson, state);
}

/** Find a seed whose first stealth check (+0) lands on the wanted side of DC 12. */
function seedFor(success: boolean): number {
  for (let seed = 1; seed < 500; seed++) {
    const face = new Rng(seed).int(1, 20);
    if ((face >= 12) === success && face !== 1 && face !== 20) return seed;
  }
  throw new Error('no seed');
}

describe('StoryRunner', () => {
  it('feeds race and name into Ink and splits speakers and tags', () => {
    const beats = setup().next();
    expect(beats).toEqual([
      { kind: 'text', text: 'You stand in the hall, Grak.', tags: ['bg:hall'] },
      { kind: 'text', text: 'A goblin, they mutter.', tags: [] },
      { kind: 'text', speaker: 'Warden', text: 'Who goes there?', tags: [] },
    ]);
  });

  it('omits race-specific lines for other races', () => {
    const texts = setup('human_wizard').next().map((b) => (b.kind === 'text' ? b.text : ''));
    expect(texts).not.toContain('A goblin, they mutter.');
  });

  it('exposes choices with check odds from #check tags', () => {
    const runner = setup();
    runner.next();
    expect(runner.choices()).toEqual([
      { index: 0, text: 'Sneak past', check: { skill: 'stealth', dc: 12, modifier: 0, chance: 0.45 } },
      { index: 1, text: 'Bribe the warden' },
    ]);
  });

  it('emits a roll beat before the text that depends on it, using the saved rng', () => {
    const runner = setup('goblin', seedFor(true));
    runner.next();
    runner.choose(0);
    const beats = runner.next();
    expect(beats[0]).toMatchObject({ kind: 'roll', skill: 'stealth', modifier: 0 });
    expect(beats[1]).toEqual({ kind: 'text', text: 'You slip by.', tags: [] });
    expect(runner.state.flags.sneaked).toBe(true);
    expect(runner.state.rngState).not.toBe(runner.state.seed);
  });

  it('takes the failure branch on a failed check', () => {
    const runner = setup('goblin', seedFor(false));
    runner.next();
    runner.choose(0);
    const texts = runner.next().flatMap((b) => (b.kind === 'text' ? [b.text] : []));
    expect(texts[0]).toBe('You trip over a bucket.');
  });

  it('applies resource changes from Ink', () => {
    const runner = setup();
    const before = runner.state.galleons;
    runner.next();
    runner.choose(1);
    runner.next();
    expect(runner.state.galleons).toBe(Math.max(0, before - 5));
  });

  it('pauses on a battle tag and resumes with the result', () => {
    const runner = setup();
    runner.next();
    runner.choose(1);
    const beats = runner.next();
    expect(beats.at(-1)).toEqual({ kind: 'battle', id: 'test_ambush' });
    expect(runner.choices()).toEqual([]);
    runner.resumeAfterBattle('won');
    expect(runner.next()).toEqual([{ kind: 'text', text: 'You won.', tags: [] }]);
    expect(runner.state.flags.won_fight).toBe(true);
    expect(runner.ended).toBe(true);
  });

  it('restores from saved Ink state', () => {
    const a = setup();
    a.next();
    const saved = a.saveState();
    const b = setup();
    b.loadState(saved);
    expect(b.choices().map((c) => c.text)).toEqual(['Sneak past', 'Bribe the warden']);
  });

  it('rejects an unknown skill in a check tag', () => {
    expect(() => StoryRunner.parseCheckTag('check:juggling:10')).toThrow(/juggling/);
    expect(() => StoryRunner.parseCheckTag('check:charms:hard')).toThrow(/DC/);
  });
});

describe('StoryRunner.goTo', () => {
  it('jumps to a named knot', () => {
    const runner = setup();
    runner.goTo('start');
    expect(runner.next()[0]).toMatchObject({ text: 'You stand in the hall, Grak.' });
  });
});

describe('StoryRunner pending battle across saves', () => {
  it('remembers which battle was in progress after loading', () => {
    const a = setup();
    a.next();
    a.choose(1);
    a.next(); // ends on the battle beat
    expect(a.pendingBattle).toBe('test_ambush');
    const b = setup();
    b.loadState(a.saveState());
    expect(b.pendingBattle).toBe('test_ambush');
    b.resumeAfterBattle('lost');
    expect(b.pendingBattle).toBeNull();
    expect(b.next()).toEqual([{ kind: 'text', text: 'You lost.', tags: [] }]);
    expect(b.state.flags.won_fight).toBeUndefined();
  });
});
