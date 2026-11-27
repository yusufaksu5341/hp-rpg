import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const { width, height } = this.scale;
    this.add
      .text(width / 2, height / 2 - 40, 'Asa ve Kader', {
        fontFamily: 'Georgia, serif',
        fontSize: '64px',
        color: '#e8d9a8',
      })
      .setOrigin(0.5);
    this.add
      .text(width / 2, height / 2 + 30, 'M0 — temel iskelet', {
        fontFamily: 'Georgia, serif',
        fontSize: '22px',
        color: '#9a8f78',
      })
      .setOrigin(0.5);
  }
}
