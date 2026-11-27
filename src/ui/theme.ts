/**
 * Design tokens. Muted, hand-painted palette: slate night skies, umber earth,
 * bone parchment, with gold reserved for magic, dice and important actions.
 */
export const palette = {
  ink: '#0d0b10',
  night: '#161a24',
  slate: '#2b3442',
  slateLight: '#4a5668',
  umber: '#5a3f2a',
  bone: '#e8dcc0',
  parchment: '#d9c9a3',
  muted: '#9a8f78',
  gold: '#d4b062',
  goldBright: '#ffd76a',
  blood: '#8c2a22',
  success: '#9fdc8a',
  failure: '#e08a7a',
  critSuccess: '#ffd76a',
  critFailure: '#ff5a4a',
  dieFace: '#2a3550',
  dieFaceDark: '#141a2a',
  mapInk: '#3a2414',
  inkRed: '#7a1e14',
  inkFaded: '#7a6248',
} as const;

export const fonts = {
  /** Everything is set in one pixel typeface, like the sprites. */
  display: '"Pixelify Sans", monospace',
  body: '"Pixelify Sans Body", "Pixelify Sans", monospace',
  /** Used for the road, signposts and the Daily Prophet. */
  hand: '"Pixelify Sans Hand", "Pixelify Sans", monospace',
} as const;

/** Phaser wants numeric colours for shapes. */
export const hex = (css: string): number => Number.parseInt(css.replace('#', ''), 16);
