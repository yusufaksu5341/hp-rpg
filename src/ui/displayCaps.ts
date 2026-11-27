import Phaser from 'phaser';
import { i18n } from '../i18n';
import { fonts } from './theme';

/**
 * Cinzel draws lowercase "i" as a dotted small cap, so "Goblin" reads as
 * "GOBLİN". Upper-casing display text with the active locale fixes that
 * (and keeps Turkish İ/I correct). Installed once, before any scene.
 */
export function installDisplayCaps(): void {
  const proto = Phaser.GameObjects.Text.prototype;
  const original = proto.setText;
  proto.setText = function (this: Phaser.GameObjects.Text, value: string | string[]) {
    const family = this.style?.fontFamily ?? '';
    if (family === fonts.display) {
      const upper = (s: string) => s.toLocaleUpperCase(i18n.locale);
      value = Array.isArray(value) ? value.map(upper) : upper(String(value));
    }
    return original.call(this, value);
  };
}
