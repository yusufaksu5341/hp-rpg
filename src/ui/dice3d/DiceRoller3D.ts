import {
  AmbientLight,
  CanvasTexture,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Quaternion,
  SRGBColorSpace,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { ATLAS_COLS, ATLAS_ROWS, buildD20Faces, buildD20Geometry, orientationFor, type D20Face } from './d20Geometry';
import { palette } from '../theme';

export interface DiceRollRequest {
  /** Faces the dice must land on, decided beforehand by the core Rng. */
  values: number[];
  /** Index of the die that counts (advantage / disadvantage); others are dimmed. */
  keptIndex?: number;
}

interface DieAnim {
  mesh: Mesh;
  material: MeshStandardMaterial;
  start: Quaternion;
  axis: Vector3;
  spin: number;
  target: Quaternion;
  from: Vector3;
  to: Vector3;
}

const DURATION_MS = 1500;
const REDUCED_DURATION_MS = 250;
const CELL = 256;

function smoothstep(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

/** Number atlas: one 256px cell per face value, number at the triangle's centroid. */
function buildAtlas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * CELL;
  canvas.height = ATLAS_ROWS * CELL;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, palette.dieFace);
  grad.addColorStop(1, palette.dieFaceDark);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let value = 1; value <= 20; value++) {
    const cell = value - 1;
    const x = (cell % ATLAS_COLS) * CELL + CELL * 0.5;
    const y = Math.floor(cell / ATLAS_COLS) * CELL + CELL * 0.6;
    ctx.font = `bold ${value >= 10 ? 74 : 86}px Georgia, serif`;
    ctx.fillStyle = value === 20 || value === 1 ? palette.goldBright : palette.gold;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 6;
    ctx.fillText(String(value), x, y);
    if (value === 6 || value === 9) {
      ctx.fillRect(x - 18, y + 40, 36, 6); // tell 6 from 9
    }
  }
  return canvas;
}

/**
 * Transparent WebGL overlay that tumbles d20s and lands them on preset faces.
 * Purely cosmetic: the result is always decided by the core rules first.
 */
export class DiceRoller3D {
  private renderer?: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(35, 1, 0.1, 100);
  private faces: D20Face[] = buildD20Faces();
  private texture?: CanvasTexture;
  private dice: Mesh[] = [];
  private frame = 0;
  private readonly onResize = () => this.resize();

  constructor(private readonly host: HTMLElement) {}

  private init(): WebGLRenderer {
    if (this.renderer) return this.renderer;
    // Rendered at low resolution and scaled up without smoothing, to match the pixel art.
    const renderer = new WebGLRenderer({ antialias: false, alpha: true });
    renderer.setPixelRatio(0.3);
    renderer.outputColorSpace = SRGBColorSpace;
    Object.assign(renderer.domElement.style, {
      position: 'absolute',
      inset: '0',
      pointerEvents: 'none',
      zIndex: '10',
      imageRendering: 'pixelated',
    });
    renderer.domElement.setAttribute('aria-hidden', 'true');
    this.host.style.position ||= 'relative';
    this.host.appendChild(renderer.domElement);

    this.camera.position.set(0, 0, 9);
    this.scene.add(new AmbientLight(0xffffff, 0.55));
    const key = new DirectionalLight(0xfff1d6, 2.2);
    key.position.set(3, 5, 8);
    this.scene.add(key);
    const rim = new PointLight(0x9fb4ff, 18, 20);
    rim.position.set(-4, -2, 4);
    this.scene.add(rim);

    this.texture = new CanvasTexture(buildAtlas());
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

    this.renderer = renderer;
    this.resize();
    window.addEventListener('resize', this.onResize);
    return renderer;
  }

  private resize(): void {
    if (!this.renderer) return;
    const { clientWidth: w, clientHeight: h } = this.host;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  private makeDie(): { mesh: Mesh; material: MeshStandardMaterial } {
    const material = new MeshStandardMaterial({
      map: this.texture,
      roughness: 0.38,
      metalness: 0.15,
      flatShading: true,
      transparent: true,
    });
    const mesh = new Mesh(buildD20Geometry(this.faces), material);
    return { mesh, material };
  }

  /** Roll; resolves once every die has settled on its preset face. */
  roll(request: DiceRollRequest): Promise<void> {
    const renderer = this.init();
    this.clear();
    cancelAnimationFrame(this.frame);

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const duration = reduced ? REDUCED_DURATION_MS : DURATION_MS;
    const count = request.values.length;
    const spacing = 2.4;

    const anims: DieAnim[] = request.values.map((value, i) => {
      const { mesh, material } = this.makeDie();
      const to = new Vector3((i - (count - 1) / 2) * spacing, 0, 0);
      const from = new Vector3(to.x - 7 + Math.random() * 2, -3.5 - Math.random(), 1.5);
      const start = new Quaternion().random();
      const axis = new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      this.scene.add(mesh);
      this.dice.push(mesh);
      return {
        mesh,
        material,
        start,
        axis,
        spin: 14 + Math.random() * 8,
        target: orientationFor(this.faces, value),
        from,
        to,
      };
    });

    const t0 = performance.now();
    return new Promise((resolve) => {
      const tick = (now: number) => {
        const t = Math.min(1, (now - t0) / duration);
        for (const a of anims) {
          // Position: ease in along the floor with decaying bounces.
          const travel = 1 - (1 - t) ** 3;
          a.mesh.position.lerpVectors(a.from, a.to, travel);
          a.mesh.position.y += Math.abs(Math.sin(t * Math.PI * 3)) * 1.6 * (1 - t) ** 2;
          // Rotation: free tumble that slows down, then slerp onto the preset face.
          const angle = a.spin * (1 - (1 - t) ** 3);
          const tumble = a.start.clone().multiply(new Quaternion().setFromAxisAngle(a.axis, angle));
          a.mesh.quaternion.copy(tumble).slerp(a.target, smoothstep((t - 0.55) / 0.45));
        }
        renderer.render(this.scene, this.camera);
        if (t < 1) {
          this.frame = requestAnimationFrame(tick);
          return;
        }
        if (request.keptIndex !== undefined) {
          anims.forEach((a, i) => {
            if (i !== request.keptIndex) a.material.opacity = 0.35;
          });
          renderer.render(this.scene, this.camera);
        }
        resolve();
      };
      this.frame = requestAnimationFrame(tick);
    });
  }

  /** Remove the dice from view. */
  clear(): void {
    for (const die of this.dice) {
      this.scene.remove(die);
      die.geometry.dispose();
      (die.material as MeshStandardMaterial).dispose();
    }
    this.dice = [];
    this.renderer?.render(this.scene, this.camera);
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.clear();
    window.removeEventListener('resize', this.onResize);
    this.texture?.dispose();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
    this.renderer = undefined;
  }
}
