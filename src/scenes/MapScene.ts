import Phaser from 'phaser';
import { addPauseControl } from '../ui/kit/PauseButton';
import { companion } from '../content/companions';
import type { MapNode } from '../core/state';
import { advance, getState, setState } from '../game/session';
import { t } from '../i18n';
import { enterNode } from '../run/flow';
import { nextNodes } from '../run/map';
import { forkNames } from '../run/places';
import { addCharacter } from '../ui/lpc/composer';
import { Tooltip } from '../ui/kit/Tooltip';
import { prophetFor, showProphet } from '../ui/kit/Prophet';
import { readProphet } from '../run/prophet';
import { drawRunHud } from '../ui/kit/RunHud';
import { drawPanel } from '../ui/kit/Panel';
import { RACES } from '../content/races';
import { fonts, hex, palette } from '../ui/theme';

const DANGER: Record<MapNode['kind'], number> = { rest: 0, shop: 0, treasure: 0, event: 1, battle: 2, elite: 3, boss: 4 };

/**
 * The road north, Banner Saga style: the party walks across a painting and
 * reaches a fork. Each signpost names a place, hints at what waits there, and
 * shows how dangerous it looks. Pick one and the party walks on.
 */
export class MapScene extends Phaser.Scene {
  private walkers: Phaser.GameObjects.Sprite[] = [];
  private bg!: Phaser.GameObjects.TileSprite;
  private choosing = true;

  constructor() {
    super('Map');
  }

  create(): void {
    const state = getState();
    const { width, height } = this.scale;
    this.walkers = [];
    this.choosing = true;

    // Painted landscape that scrolls slowly while the party walks.
    this.bg = this.add.tileSprite(0, 0, width, height, 'art-map').setOrigin(0).setDepth(-10);
    const src = this.textures.get('art-map').getSourceImage() as HTMLImageElement;
    const scale = Math.max(width / src.width, height / src.height);
    this.bg.setTileScale(scale, scale);
    this.add.rectangle(0, 0, width, height, 0x07060b, 0.35).setOrigin(0).setDepth(-9);
    this.add.rectangle(0, height - 150, width, 150, 0x07060b, 0.55).setOrigin(0).setDepth(-8);

    const tooltip = new Tooltip(this);
    drawRunHud(this, state, tooltip);
    addPauseControl(this);
    this.drawJourney(state.position?.row ?? -1, state.map.rows);
    if (!state.position) this.actBanner(state.act ?? 1);

    // The party, walking right along the bottom of the painting.
    const sized = (race: keyof typeof RACES) => 2.6 * RACES[race].size;
    const party = [
      { look: state.player.look, size: sized(state.player.race) },
      ...state.party.map((c) => ({ look: companion(c.id).look, size: 2.6 * (companion(c.id).size ?? 1) })),
    ];
    party.forEach((p, i) => {
      const sprite = addCharacter(this, 250 - i * 95, height - 70, p.look, 'right', p.size).setOrigin(0.5, 0.9);
      this.walkers.push(sprite);
    });
    this.time.delayedCall(50, () => this.walk(true));
    this.time.delayedCall(1400, () => this.walk(false));

    // Signposts for the fork in the road.
    const options = nextNodes(state.map, state.position);
    this.add
      .text(width / 2, 120, options.length > 1 ? t('road.fork') : t('road.onward'), { fontFamily: fonts.hand, fontSize: '30px', color: palette.bone, stroke: palette.ink, strokeThickness: 4 })
      .setOrigin(0.5);
    // Shrink the signposts so any number of forks fits on screen.
    const gap = options.length > 3 ? 14 : 30;
    const cardW = Math.min(290, Math.floor((width - 60 - gap * (options.length - 1)) / Math.max(1, options.length)));
    const total = options.length * cardW + (options.length - 1) * gap;
    const names = forkNames(options, state.seed + (state.act ?? 1) * 101);
    options.forEach((node, i) => this.signpost(node, names[i]!, width / 2 - total / 2 + i * (cardW + gap), 170, cardW, tooltip));

    const news = prophetFor(state);
    if (news) {
      setState(readProphet(state, news));
      this.time.delayedCall(900, () => void showProphet(this, news, state.act ?? 1));
    }
  }

  update(_t: number, dt: number): void {
    if (this.walkers.some((w) => w.anims.isPlaying && w.anims.currentAnim?.key.includes('walk'))) {
      this.bg.tilePositionX += dt * 0.03;
    }
  }

  private walk(on: boolean): void {
    for (const w of this.walkers) {
      const key = w.getData('lpcKey') as string | undefined;
      if (key) w.play(on ? `${key}-walk-right` : `${key}-idle-right`, true);
    }
  }

  /** At the start of an act: its title and, for act two, a line on what changed. */
  private actBanner(act: number): void {
    const { width, height } = this.scale;
    const layer = this.add.container(0, 0).setDepth(250);
    // Under the signposts, over the road, on a dark band so it reads over anything.
    const cy = height - 190;
    layer.add(this.add.rectangle(0, cy - 44, width, act >= 2 ? 130 : 88, 0x05040a, 0.78).setOrigin(0));
    const title = this.add
      .text(width / 2, cy, t(act >= 2 ? 'act.two' : 'act.one'), { fontFamily: fonts.display, fontSize: '40px', color: palette.goldBright, stroke: palette.ink, strokeThickness: 6 })
      .setOrigin(0.5);
    layer.add(title);
    if (act >= 2) {
      layer.add(
        this.add
          .text(width / 2, cy + 30, t('act.twoIntro'), { fontFamily: fonts.body, fontSize: '22px', color: palette.bone, stroke: palette.ink, strokeThickness: 4, align: 'center', wordWrap: { width: 760 } })
          .setOrigin(0.5, 0),
      );
    }
    layer.setAlpha(0);
    this.tweens.add({ targets: layer, alpha: 1, duration: 500, hold: 2200, yoyo: true, onComplete: () => layer.destroy() });
  }

  /** Twelve stones along the top: where you have been, where you are, and the boss at the end. */
  private drawJourney(row: number, rows: number): void {
    const { width } = this.scale;
    const left = width / 2 - 330;
    const g = this.add.graphics();
    g.lineStyle(2, hex(palette.gold), 0.5).lineBetween(left, 92, left + 660, 92);
    for (let r = 0; r < rows; r++) {
      const x = left + (r * 660) / (rows - 1);
      const done = r <= row;
      const boss = r === rows - 1;
      g.fillStyle(hex(boss ? palette.critFailure : done ? palette.goldBright : palette.slate), 1);
      g.fillCircle(x, 92, boss ? 9 : r === row ? 8 : 5);
      if (r === row) g.lineStyle(2, hex(palette.bone), 1).strokeCircle(x, 92, 12);
    }
  }

  private signpost(node: MapNode, place: string, x: number, y: number, w: number, tooltip: Tooltip): void {
    const h = 300;
    const g = this.add.graphics();
    const draw = (hover: boolean) => {
      g.clear();
      // A wooden sign on a post.
      g.fillStyle(hex(palette.umber), 1).fillRect(x + w / 2 - 8, y + h - 10, 16, 60);
      drawPanel(g, x, y, w, h, { alpha: 0.95, border: hover ? palette.goldBright : palette.gold });
    };
    draw(false);
    this.add.image(x + w / 2, y + 62, `icon-node-${node.kind}`).setDisplaySize(64, 64).setTint(hex(node.kind === 'elite' || node.kind === 'boss' ? palette.critFailure : palette.parchment));
    const compact = w < 230;
    this.add.text(x + w / 2, y + 112, place, { fontFamily: fonts.hand, fontSize: compact ? '19px' : '25px', color: palette.goldBright, align: 'center', wordWrap: { width: w - 30 } }).setOrigin(0.5, 0);
    this.add.text(x + w / 2, y + 170, t(`road.hint.${node.kind}`), { fontFamily: fonts.body, fontSize: compact ? '14px' : '18px', color: palette.bone, align: 'center', wordWrap: { width: w - 36 }, fontStyle: 'italic' }).setOrigin(0.5, 0);
    // Danger: up to four skulls.
    const danger = DANGER[node.kind];
    for (let i = 0; i < 4; i++) {
      this.add.image(x + w / 2 + (i - 1.5) * Math.min(30, w / 6), y + h - 34, 'icon-spell-skull').setDisplaySize(22, 22).setTint(hex(i < danger ? palette.critFailure : palette.slate)).setAlpha(i < danger ? 1 : 0.5);
    }
    const zone = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw(true)).on('pointerout', () => draw(false)).on('pointerup', () => this.choose(node));
    tooltip.attach(zone, () => ({ title: `${place} · ${t(`node.${node.kind}`)}`, lines: [t('map.floor', { n: node.row + 1, total: getState().map.rows })] }));
  }

  /** Walk off the right edge of the screen, then step into the chosen place. */
  private choose(node: MapNode): void {
    if (!this.choosing) return;
    this.choosing = false;
    this.walk(true);
    this.tweens.add({
      targets: this.walkers,
      x: `+=${this.scale.width}`,
      duration: 1600,
      ease: 'Linear',
      onComplete: () => advance(this, enterNode(getState(), node.row, node.col)),
    });
    this.cameras.main.fadeOut(1500, 7, 6, 11);
  }
}
