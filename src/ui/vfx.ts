import Phaser from 'phaser';

type Shape = 'bolt' | 'stream' | 'heal' | 'shield' | 'gust' | 'slash' | 'lightning' | 'flash' | 'pull' | 'self' | 'rock' | 'swarm' | 'fireworks';

interface SpellFx {
  shape: Shape;
  color: number;
  /** Second colour for sparks. */
  spark?: number;
  /** Burst size on impact. */
  burst?: number;
  /** Knock the target back and send its wand flying (Expelliarmus). */
  disarm?: boolean;
}

const FX: Record<string, SpellFx> = {
  strike: { shape: 'bolt', color: 0xffd76a, burst: 8 },
  stupefy: { shape: 'bolt', color: 0xff3b30, spark: 0xffb0a0, burst: 16 },
  expelliarmus: { shape: 'bolt', color: 0xd81e1e, spark: 0xff7a6a, burst: 14, disarm: true },
  impedimenta: { shape: 'gust', color: 0xf5e06a, burst: 10 },
  incendio: { shape: 'stream', color: 0xff7a1a, spark: 0xffd76a, burst: 22 },
  petrificus: { shape: 'bolt', color: 0xe8f0ff, spark: 0xa0b8ff, burst: 14 },
  confringo: { shape: 'bolt', color: 0xff8c2a, spark: 0xffe08a, burst: 40 },
  glacius: { shape: 'bolt', color: 0x9fe6ff, spark: 0xffffff, burst: 24 },
  depulso: { shape: 'gust', color: 0xdfe8ff, burst: 12 },
  everte: { shape: 'gust', color: 0xc8d8ff, burst: 10 },
  diffindo: { shape: 'slash', color: 0xffffff, burst: 10 },
  reducto: { shape: 'bolt', color: 0x8ac8ff, spark: 0xffffff, burst: 36 },
  serpensortia: { shape: 'stream', color: 0x4fbf4a, spark: 0x2a7a2a, burst: 14 },
  herbivicus: { shape: 'stream', color: 0x6acb3a, spark: 0xb0e070, burst: 16 },
  incarcerous: { shape: 'slash', color: 0x9a6a3a, burst: 12 },
  aguamenti: { shape: 'heal', color: 0x6ab8ff },
  episkey: { shape: 'heal', color: 0x7aff8a },
  vulnera: { shape: 'heal', color: 0xb0ffb8 },
  protego: { shape: 'shield', color: 0x9fd8ff },
  patronus: { shape: 'bolt', color: 0xe8f4ff, spark: 0xbfdcff, burst: 50 },
  arania_exumai: { shape: 'bolt', color: 0x6ab0ff, spark: 0xffffff, burst: 20 },
  lumos_maxima: { shape: 'flash', color: 0xffffff },
  crucio: { shape: 'lightning', color: 0xc040ff, spark: 0xff4080, burst: 18 },
  dolohov_curse: { shape: 'stream', color: 0x9a3aff, spark: 0xd090ff, burst: 26 },
  accio: { shape: 'pull', color: 0xbfe0ff },
  finite: { shape: 'heal', color: 0xffffff },
  rennervate: { shape: 'heal', color: 0xffd76a },
  wingardium: { shape: 'rock', color: 0x8a8070 },
  silencio: { shape: 'bolt', color: 0x8a9ab0, spark: 0xd0d8e8, burst: 10 },
  tarantallegra: { shape: 'swarm', color: 0xff9ad0 },
  animagus: { shape: 'self', color: 0x2a2a2a },
  metamorph: { shape: 'self', color: 0xff6ad5 },
  vigilance: { shape: 'self', color: 0x6ab0ff },
  riddikulus: { shape: 'bolt', color: 0xffe08a, spark: 0xffffff, burst: 18 },
  sectumsempra: { shape: 'slash', color: 0xc01010, burst: 24 },
  levicorpus: { shape: 'gust', color: 0xe8e0ff, burst: 8 },
  bat_bogey: { shape: 'swarm', color: 0x3a2a3a },
  whizbang: { shape: 'fireworks', color: 0xff6a2a, spark: 0x6aff9a },
  protego_maxima: { shape: 'shield', color: 0xbfe8ff },
  elf_magic: { shape: 'gust', color: 0xfff0a0, burst: 14 },
  umbrella_jinx: { shape: 'bolt', color: 0xff8ac8, spark: 0xffd0e8, burst: 12 },
  punch: { shape: 'slash', color: 0xe8dcc0, burst: 6 },
  bite: { shape: 'slash', color: 0x9a1010, burst: 14 },
};

const PIXEL = 'fx-pixel';

function ensurePixel(scene: Phaser.Scene): void {
  if (scene.textures.exists(PIXEL)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0xffffff, 1).fillRect(0, 0, 4, 4);
  g.generateTexture(PIXEL, 4, 4);
  g.destroy();
}

function burst(scene: Phaser.Scene, x: number, y: number, color: number, count: number, speed = 160): void {
  const p = scene.add.particles(x, y, PIXEL, {
    speed: { min: speed * 0.3, max: speed },
    angle: { min: 0, max: 360 },
    lifespan: { min: 250, max: 600 },
    scale: { start: 1.4, end: 0 },
    tint: color,
    blendMode: 'ADD',
    emitting: false,
  });
  p.setDepth(60);
  p.explode(count, 0, 0);
  scene.time.delayedCall(800, () => p.destroy());
}

function tween(scene: Phaser.Scene, config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
  return new Promise((resolve) => scene.tweens.add({ ...config, onComplete: () => resolve() }));
}

/**
 * Play the visual for a spell (or a basic wand strike) from the caster's wand
 * tip to the target. Resolves when the effect has landed.
 */
export async function castFx(
  scene: Phaser.Scene,
  spellId: string,
  from: [number, number],
  to: [number, number],
  target?: Phaser.GameObjects.Container,
  opts: { wandTo?: [number, number]; radius?: number } = {},
): Promise<void> {
  ensurePixel(scene);
  const fx = FX[spellId] ?? FX.strike!;
  const [fx0, fy0] = from;
  const [tx, ty] = to;
  const dist = Phaser.Math.Distance.Between(fx0, fy0, tx, ty);
  const duration = Math.max(160, Math.min(420, dist * 1.1));

  switch (fx.shape) {
    case 'heal': {
      const p = scene.add.particles(tx, ty + 20, PIXEL, {
        speedY: { min: -90, max: -40 },
        speedX: { min: -25, max: 25 },
        lifespan: 700,
        scale: { start: 1.3, end: 0 },
        tint: fx.color,
        blendMode: 'ADD',
        frequency: 25,
        quantity: 2,
      }).setDepth(60);
      await new Promise((r) => scene.time.delayedCall(550, r));
      p.stop();
      scene.time.delayedCall(800, () => p.destroy());
      return;
    }
    case 'pull': {
      // Ribbons run from the target back to the caster.
      for (let i = 0; i < 3; i++) {
        const arc = scene.add.ellipse(tx, ty + (i - 1) * 10, 30, 14).setStrokeStyle(2, fx.color, 0.9).setDepth(60);
        void tween(scene, { targets: arc, x: fx0, y: fy0 + (i - 1) * 6, scaleX: 0.4, alpha: 0, duration: duration + i * 70 }).then(() => arc.destroy());
      }
      await new Promise((r) => scene.time.delayedCall(duration, r));
      return;
    }
    case 'self': {
      // A swirl of colour closes in around the caster.
      const ring = scene.add.circle(fx0, fy0 + 10, 48).setStrokeStyle(4, fx.color, 0.9).setDepth(60);
      await tween(scene, { targets: ring, radius: 8, alpha: 0.1, duration: 420, ease: 'Cubic.In' });
      ring.destroy();
      burst(scene, fx0, fy0, fx.color, 24, 120);
      return;
    }
    case 'rock': {
      const rock = scene.add.rectangle(tx, ty - 160, 22, 18, fx.color).setStrokeStyle(2, 0x000000).setDepth(62);
      await tween(scene, { targets: rock, y: ty - 6, angle: 200, duration: 300, ease: 'Quad.In' });
      rock.destroy();
      burst(scene, tx, ty, fx.color, 18, 140);
      scene.cameras.main.shake(120, 0.004);
      return;
    }
    case 'swarm': {
      // A cloud of little flapping things pours onto the target.
      for (let i = 0; i < 8; i++) {
        const b = scene.add.rectangle(fx0, fy0, 6, 4, fx.color).setDepth(61);
        void tween(scene, {
          targets: b, x: tx + Phaser.Math.Between(-22, 22), y: ty + Phaser.Math.Between(-26, 10),
          angle: Phaser.Math.Between(-180, 180), duration: duration + i * 40, ease: 'Sine.InOut',
        }).then(() => tween(scene, { targets: b, alpha: 0, duration: 200 }).then(() => b.destroy()));
      }
      await new Promise((r) => scene.time.delayedCall(duration + 200, r));
      return;
    }
    case 'fireworks': {
      const r = (opts.radius ?? 1) * 70;
      for (let i = 0; i < 5; i++) {
        const x = tx + Phaser.Math.Between(-r, r);
        const y = ty + Phaser.Math.Between(-r, r / 2);
        burst(scene, x, y, i % 2 ? fx.color : (fx.spark ?? fx.color), 16, 180);
        await new Promise((res) => scene.time.delayedCall(90, res));
      }
      return;
    }
    case 'shield': {
      const ring = scene.add.circle(tx, ty, 10).setStrokeStyle(4, fx.color, 1).setFillStyle(fx.color, 0.15).setDepth(60);
      await tween(scene, { targets: ring, radius: 44, alpha: 0.2, duration: 450, ease: 'Cubic.Out' });
      ring.destroy();
      burst(scene, tx, ty, fx.color, 12, 80);
      return;
    }
    case 'flash': {
      const { width, height } = scene.scale;
      const flash = scene.add.rectangle(0, 0, width, height, fx.color, 0.8).setOrigin(0).setDepth(70);
      await tween(scene, { targets: flash, alpha: 0, duration: 380 });
      flash.destroy();
      burst(scene, tx, ty, fx.color, 20);
      return;
    }
    case 'lightning': {
      const g = scene.add.graphics().setDepth(60);
      for (let i = 0; i < 3; i++) {
        g.clear().lineStyle(3, fx.color, 1);
        g.beginPath();
        g.moveTo(fx0, fy0);
        for (let k = 1; k < 8; k++) {
          const t = k / 8;
          g.lineTo(fx0 + (tx - fx0) * t + Phaser.Math.Between(-12, 12), fy0 + (ty - fy0) * t + Phaser.Math.Between(-12, 12));
        }
        g.lineTo(tx, ty);
        g.strokePath();
        await new Promise((r) => scene.time.delayedCall(90, r));
      }
      g.destroy();
      burst(scene, tx, ty, fx.spark ?? fx.color, fx.burst ?? 12);
      return;
    }
    case 'slash': {
      const line = scene.add.rectangle(tx, ty, 4, 70, fx.color).setAngle(35).setDepth(60).setScale(1, 0);
      await tween(scene, { targets: line, scaleY: 1, duration: 120 });
      await tween(scene, { targets: line, alpha: 0, duration: 200 });
      line.destroy();
      burst(scene, tx, ty, fx.color, fx.burst ?? 10, 120);
      return;
    }
    case 'gust': {
      for (let i = 0; i < 3; i++) {
        const arc = scene.add.ellipse(fx0, fy0 + (i - 1) * 10, 18, 40).setStrokeStyle(3, fx.color, 0.8).setDepth(60);
        void tween(scene, { targets: arc, x: tx, y: ty + (i - 1) * 10, scaleX: 2, alpha: 0, duration: duration + i * 60 }).then(() => arc.destroy());
      }
      await new Promise((r) => scene.time.delayedCall(duration, r));
      burst(scene, tx, ty, fx.color, fx.burst ?? 10, 120);
      return;
    }
    default: {
      // Bolt or stream: a glowing head with a particle trail.
      const head = scene.add.circle(fx0, fy0, fx.shape === 'stream' ? 7 : 5, fx.color).setDepth(61);
      const trail = scene.add.particles(0, 0, PIXEL, {
        follow: head,
        lifespan: fx.shape === 'stream' ? 380 : 220,
        speed: fx.shape === 'stream' ? { min: 10, max: 60 } : 8,
        scale: { start: fx.shape === 'stream' ? 1.6 : 1.1, end: 0 },
        tint: [fx.color, fx.spark ?? fx.color],
        blendMode: 'ADD',
        frequency: 12,
        quantity: fx.shape === 'stream' ? 3 : 1,
      }).setDepth(60);
      await tween(scene, { targets: head, x: tx, y: ty, duration, ease: 'Quad.In' });
      head.destroy();
      trail.stop();
      scene.time.delayedCall(500, () => trail.destroy());
      burst(scene, tx, ty, fx.spark ?? fx.color, (fx.burst ?? 14) * (opts.radius ? 2 : 1), opts.radius ? 260 : 160);
      if (target) {
        // The target staggers back from the hit.
        const dir = tx > fx0 ? 1 : -1;
        await tween(scene, { targets: target, x: target.x + dir * (fx.disarm ? 22 : 8), duration: 110, yoyo: true, ease: 'Quad.Out' });
      }
    }
  }
}

/** Expelliarmus: the wand spins out of the target's hand and lands on its tile. */
export async function wandFlight(scene: Phaser.Scene, from: [number, number], to: [number, number]): Promise<void> {
  const wand = scene.add.image(from[0], from[1] - 10, 'fx-wand').setDepth(62).setScale(2.4);
  const dir = to[0] >= from[0] ? 1 : -1;
  const peak = Math.min(from[1], to[1]) - 90;
  await tween(scene, { targets: wand, x: (from[0] + to[0]) / 2, y: peak, angle: 360 * dir, duration: 300, ease: 'Quad.Out' });
  await tween(scene, { targets: wand, x: to[0], y: to[1] + 10, angle: 720 * dir, duration: 300, ease: 'Quad.In' });
  wand.destroy();
}

/**
 * A tiny pixel-art wand texture: dark wood, a lighter handle and a pale tip.
 * Drawn once; characters hold it in battle.
 */
export function ensureWandTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('fx-wand')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0x3a2414, 1).fillRect(0, 2, 2, 11);
  g.fillStyle(0x6a4428, 1).fillRect(0, 9, 2, 4);
  g.fillStyle(0xe8dcc0, 1).fillRect(0, 0, 2, 2);
  g.generateTexture('fx-wand', 2, 13);
  g.destroy();
}
