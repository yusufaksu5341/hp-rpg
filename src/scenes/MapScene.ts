import Phaser from 'phaser';
import type { MapNode } from '../core/state';
import { advance, getState, setState } from '../game/session';
import { t } from '../i18n';
import { enterNode } from '../run/flow';
import { nextNodes } from '../run/map';
import { prophetFor, showProphet } from '../ui/kit/Prophet';
import { drawRunHud } from '../ui/kit/RunHud';
import { Tooltip } from '../ui/kit/Tooltip';
import { fonts, hex, palette } from '../ui/theme';

const NODE_INK: Record<MapNode['kind'], string> = {
  battle: palette.mapInk,
  elite: palette.inkRed,
  boss: palette.inkRed,
  event: palette.mapInk,
  rest: palette.mapInk,
  shop: palette.mapInk,
  treasure: palette.mapInk,
};

/** The branching road, drawn in ink on old parchment like a charmed map. */
export class MapScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  create(): void {
    const state = getState();
    const { width, height } = this.scale;
    const paper = this.add.image(width / 2, height / 2, 'art-parchment').setDepth(-10);
    paper.setScale(Math.max(width / paper.width, height / paper.height));
    // Darken the edges a little, like a folded, much-handled map.
    const edge = this.add.graphics().setDepth(-9);
    for (let i = 0; i < 10; i++) {
      edge.lineStyle(14, 0x2a1a0c, 0.05);
      edge.strokeRect(i * 7, i * 7, width - i * 14, height - i * 14);
    }
    const tooltip = new Tooltip(this);
    drawRunHud(this, state, tooltip);

    const map = state.map;
    const top = 120;
    const bottom = height - 44;
    const left = width / 2 - ((map.cols - 1) * 120) / 2;
    const pos = (n: { row: number; col: number }): [number, number] => [
      left + n.col * 120,
      bottom - (n.row * (bottom - top)) / (map.rows - 1),
    ];

    const here = state.position;
    const options = nextNodes(map, here);
    const isOption = (n: MapNode) => options.some((o) => o.row === n.row && o.col === n.col);
    const visited = state.visited ?? (here ? [[here.row, here.col] as [number, number]] : []);
    const wasVisited = (n: MapNode) => visited.some(([r, c]) => r === n.row && c === n.col);

    // Dashed ink roads.
    const g = this.add.graphics();
    const dashed = (x1: number, y1: number, x2: number, y2: number, color: string, alpha: number, w: number) => {
      const len = Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.floor(len / 9);
      g.lineStyle(w, hex(color), alpha);
      for (let i = 0; i < steps; i += 2) {
        const a = i / steps;
        const b = Math.min(1, (i + 1) / steps);
        g.lineBetween(x1 + (x2 - x1) * a, y1 + (y2 - y1) * a, x1 + (x2 - x1) * b, y1 + (y2 - y1) * b);
      }
    };
    for (const n of map.nodes) {
      const [x1, y1] = pos(n);
      for (const c of n.next) {
        const [x2, y2] = pos({ row: n.row + 1, col: c });
        const fromHere = here && n.row === here.row && n.col === here.col;
        dashed(x1, y1, x2, y2, fromHere ? palette.inkRed : palette.mapInk, fromHere ? 0.85 : 0.35, fromHere ? 3 : 2);
      }
    }

    // Footsteps along the road already walked.
    for (let i = 1; i < visited.length; i++) {
      const [ax, ay] = pos({ row: visited[i - 1]![0], col: visited[i - 1]![1] });
      const [bx, by] = pos({ row: visited[i]![0], col: visited[i]![1] });
      const angle = Phaser.Math.Angle.Between(ax, ay, bx, by) + Math.PI / 2;
      for (const f of [0.33, 0.66]) {
        this.add
          .image(ax + (bx - ax) * f, ay + (by - ay) * f, 'icon-map-steps')
          .setDisplaySize(20, 20)
          .setRotation(angle)
          .setTint(hex(palette.mapInk))
          .setAlpha(0.8);
      }
    }

    // Nodes as inked symbols.
    for (const n of map.nodes) {
      const [x, y] = pos(n);
      const current = here && n.row === here.row && n.col === here.col;
      const option = isOption(n);
      const size = n.kind === 'boss' ? 60 : 36;
      if (current || option) {
        this.add.circle(x, y, size / 2 + 8).setStrokeStyle(current ? 3 : 2, hex(current ? palette.inkRed : palette.mapInk), current ? 1 : 0.7);
      }
      const icon = this.add
        .image(x, y, `icon-node-${n.kind}`)
        .setDisplaySize(size, size)
        .setTint(hex(NODE_INK[n.kind]))
        .setAlpha(wasVisited(n) && !current ? 0.35 : option || !here ? 0.95 : 0.6);
      if (option) {
        this.tweens.add({ targets: icon, scale: icon.scale * 1.15, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        icon.setInteractive({ useHandCursor: true }).on('pointerup', () => advance(this, enterNode(getState(), n.row, n.col)));
      }
      tooltip.attach(icon, () => ({ title: t(`node.${n.kind}`), lines: [t('map.floor', { n: n.row + 1, total: map.rows })] }));
    }

    this.add.text(width - 28, 84, t('map.title'), { fontFamily: fonts.hand, fontSize: '34px', color: palette.mapInk }).setOrigin(1, 0);
    this.add
      .text(width - 28, 126, `${t('map.subtitle')}\n${t('map.floor', { n: (here?.row ?? -1) + 1, total: map.rows })}\n${t('map.choose')}`, {
        fontFamily: fonts.hand,
        fontSize: '19px',
        fontStyle: 'italic',
        color: palette.mapInk,
        align: 'right',
        lineSpacing: 4,
      })
      .setOrigin(1, 0);

    // Now and then, an owl brings the Daily Prophet.
    const news = prophetFor(state);
    if (news) {
      setState({ ...state, flags: { ...state.flags, [news.flag]: news.id } });
      showProphet(this, news);
    }
  }
}
