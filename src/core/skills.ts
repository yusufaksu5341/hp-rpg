import { abilityModifier, proficiencyBonus, type AbilityId, type Character } from './state';

/** Wizarding skills and the ability each one rolls with. */
export const SKILLS = {
  athletics: 'str',
  stealth: 'dex',
  sleight_of_hand: 'dex',
  endurance: 'con',
  charms: 'int',
  transfiguration: 'int',
  potions: 'int',
  dark_arts_defense: 'int',
  lore: 'int',
  perception: 'wis',
  insight: 'wis',
  herbology: 'wis',
  creatures: 'wis',
  divination: 'wis',
  occlumency: 'wis',
  persuasion: 'cha',
  deception: 'cha',
  intimidation: 'cha',
} as const satisfies Record<string, AbilityId>;

export type SkillId = keyof typeof SKILLS;

export function isSkillId(value: unknown): value is SkillId {
  return typeof value === 'string' && Object.hasOwn(SKILLS, value);
}

export function skillModifier(c: Character, skill: SkillId): number {
  const mod = abilityModifier(c.abilities[SKILLS[skill]]);
  return c.proficiencies.includes(skill) ? mod + proficiencyBonus(c.level) : mod;
}
