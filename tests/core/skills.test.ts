import { describe, expect, it } from 'vitest';
import { SKILLS, isSkillId, skillModifier } from '../../src/core/skills';
import { createNewGame } from '../../src/core/state';

describe('skills', () => {
  const base = createNewGame({ name: 'A', race: 'goblin', seed: 1, now: 0 }).player;

  it('maps every skill to a valid ability', () => {
    for (const ability of Object.values(SKILLS)) {
      expect(['str', 'dex', 'con', 'int', 'wis', 'cha']).toContain(ability);
    }
  });

  it('uses the ability modifier when not proficient', () => {
    const c = { ...base, abilities: { ...base.abilities, dex: 14 } };
    expect(skillModifier(c, 'stealth')).toBe(2);
  });

  it('adds the proficiency bonus when proficient', () => {
    const c = { ...base, level: 1, abilities: { ...base.abilities, int: 16 }, proficiencies: ['charms'] };
    expect(skillModifier(c, 'charms')).toBe(3 + 2);
  });

  it('recognises skill ids', () => {
    expect(isSkillId('charms')).toBe(true);
    expect(isSkillId('juggling')).toBe(false);
  });
});
