/** A full-body character built from LPC sprite layers (see content/lpc/manifest.json). */
export interface Look {
  body: 'male' | 'female' | 'zombie' | 'skeleton';
  /** Body palette name from content/lpc/palettes.json (e.g. light, olive, brown, green, fur_grey). */
  skin: string;
  head:
    | 'human_male'
    | 'human_female'
    | 'human_male_elderly'
    | 'human_female_elderly'
    | 'human_male_gaunt'
    | 'goblin'
    | 'troll'
    | 'wolf'
    | 'zombie'
    | 'skeleton';
  hair?: { style: string; color: string };
  beard?: { style: 'beard' | 'winter' | 'mustache'; color: string };
  /** robe exists only for female bodies and frock only for male ones; shirt is recoloured. */
  outfit?: { kind: 'robe' | 'frock' | 'shirt'; color: string };
  cape?: string;
  hat?: { kind: 'wizard' | 'hood'; color: string };
  mask?: string;
  glasses?: { kind: 'round' | 'halfmoon'; color: string };
  scarf?: string;
  legs?: string;
  feet?: string;
}

export const HAIR_STYLES = [
  'messy1', 'messy2', 'bedhead', 'unkempt', 'plain', 'parted', 'page', 'pixie', 'spiked', 'buzzcut', 'balding',
  'bob', 'curly_short', 'curly_long', 'long', 'long_straight', 'bangslong', 'ponytail', 'braid', 'xlong',
] as const;

export const HAIR_COLORS = ['black', 'raven', 'dark_brown', 'chestnut', 'light_brown', 'ginger', 'redhead', 'red', 'blonde', 'platinum', 'gray', 'white'] as const;

export const CLOTH_COLORS = ['black', 'charcoal', 'gray', 'navy', 'blue', 'maroon', 'red', 'forest', 'green', 'brown', 'purple', 'yellow', 'tan', 'white'] as const;

/** Hogwarts house colours, used for scarves and robe trims. */
export const HOUSE_COLORS = { gryffindor: 'maroon', slytherin: 'forest', ravenclaw: 'navy', hufflepuff: 'yellow' } as const;
export type House = keyof typeof HOUSE_COLORS;

export const FROCK_COLORS = ['black', 'navy', 'charcoal', 'maroon', 'forest', 'blue', 'brown', 'gray', 'purple', 'yellow'] as const;
export const ROBE_COLORS = ['black', 'blue', 'brown', 'dark_gray', 'forest_green', 'purple', 'red', 'white'] as const;
export const HAT_COLORS = ['black', 'navy', 'maroon', 'forest', 'purple', 'charcoal', 'brown', 'gray', 'blue'] as const;
