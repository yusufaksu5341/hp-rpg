import Phaser from 'phaser';

export type ArtKey = 'title' | 'map' | 'battle' | 'event' | 'rest' | 'boss' | 'parchment';

/** Tags in the Ink events use these ids; anything unknown falls back to the event painting. */
const TAG_TO_ART: Record<string, ArtKey> = {
  title: 'title', map: 'map', road: 'map', battle: 'battle', event: 'event', vault: 'event', rest: 'rest', boss: 'boss',
};

export function artForTag(tag: string): ArtKey {
  return TAG_TO_ART[tag] ?? 'event';
}

/**
 * Full-screen painting, scaled to cover, with a dark wash so text on top
 * stays readable. Reuses `existing` when given (for changing backdrops).
 */
export function paintingBackdrop(
  scene: Phaser.Scene,
  art: ArtKey,
  dim = 0.45,
  existing?: Phaser.GameObjects.Image,
): Phaser.GameObjects.Image {
  const { width, height } = scene.scale;
  const img = (existing ?? scene.add.image(width / 2, height / 2, `art-${art}`)).setTexture(`art-${art}`).setDepth(-10);
  const scale = Math.max(width / img.width, height / img.height);
  img.setScale(scale).setPosition(width / 2, height / 2);
  if (!existing) scene.add.rectangle(0, 0, width, height, 0x07060b, dim).setOrigin(0).setDepth(-9);
  return img;
}
