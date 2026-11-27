import Phaser from 'phaser';
import type { MapNode } from '../core/state';
import { advance, getState } from '../game/session';
import { t } from '../i18n';
import { enterNode } from '../run/flow';
import { nextNodes } from '../run/map';
import { paintingBackdrop } from '../ui/Backdrop';
import { drawRunHud } from '../ui/kit/RunHud';
import { Tooltip } from '../ui/kit/Tooltip';
import { fonts, hex, palette } from '../ui/theme';

const NODE_COLOR: Record<MapNode['kind'], string> = {
  battle: palette.parchment,
  elite: palette.failure,
  boss: palette.critFailure,
  event: palette.success,
  rest: palette.goldBright,
  shop: palette.gold,
  treasure: palette.goldBright,
};

/** The branching road: pick the next node from those connected to where you stand. */
export class MapScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  create(): void {
    const state = getState();
    const { width, height } = this.scale;
    paintingBackdrop(this, 'map', 0.55);
    const tooltip = new Tooltip(this);
    drawRunHud(this, state, tooltip);

    const map = state.map;
    const top = 110;
    const bottom = height - 40;
    const left = width / 2 - ((map.cols - 1) * 120) / 2;
    const pos = (n: { row: number; col: number }): [number, number] => [
      left + n.col * 120,
      bottom - (n.row * (bottom - top)) / (map.rows - 1),
    ];

    const here = state.position;
    const options = nextNodes(map, here);
    const isOption = (n: MapNode) => options.some((o) => o.row === n.row && o.col === n.col);

    // Edges.
    const g = this.add.graphics();
    for (const n of map.nodes) {
      const [x1, y1] = pos(n);
      for (const c of n.next) {
        const [x2, y2] = pos({ row: n.row + 1, col: c });
        const fromHere = here && n.row === here.row && n.col === here.col;
        g.lineStyle(fromHere ? 3 : 2, hex(fromHere ? palette.goldBright : palette.bone), fromHere ? 0.9 : 0.25);
        g.lineBetween(x1, y1, x2, y2);
      }
    }

    // Nodes.
    for (const n of map.nodes) {
      const [x, y] = pos(n);
      const passed = here ? n.row <= here.row : false;
      const current = here && n.row === here.row && n.col === here.col;
      const option = isOption(n);
      const size = n.kind === 'boss' ? 64 : 38;
      this.add.circle(x, y, size / 2 + 6, hex(palette.ink), 0.85).setStrokeStyle(current ? 3 : 1, hex(current ? palette.goldBright : palette.slateLight));
      const icon = this.add
        .image(x, y, `icon-node-${n.kind}`)
        .setDisplaySize(size, size)
        .setTint(hex(NODE_COLOR[n.kind]))
        .setAlpha(passed && !current ? 0.35 : option || !here ? 1 : 0.7);
      if (option) {
        this.tweens.add({ targets: icon, scale: icon.scale * 1.18, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        icon.setInteractive({ useHandCursor: true }).on('pointerup', () => advance(this, enterNode(getState(), n.row, n.col)));
      }
      tooltip.attach(icon, () => ({ title: t(`node.${n.kind}`), lines: [t('map.floor', { n: n.row + 1, total: map.rows })] }));
    }

    this.add.text(width - 24, 84, t('map.title'), { fontFamily: fonts.display, fontSize: '26px', color: palette.bone }).setOrigin(1, 0);
    this.add
      .text(width - 24, 118, `${t('map.floor', { n: (here?.row ?? -1) + 1, total: map.rows })}\n${t('map.choose')}`, {
        fontFamily: fonts.body,
        fontSize: '18px',
        color: palette.parchment,
        align: 'right',
      })
      .setOrigin(1, 0);
  }
}
