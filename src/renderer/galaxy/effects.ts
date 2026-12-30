import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type Vector3 } from 'three';
import type { Shared } from './build';
import { beamFrag, beamVert, spriteFrag, spriteVert } from './shaders';

const enum Kind { Flash, Wave, FlatWave, Halo, Orbit }
const SPRITES = 96, BEAMS = 48, SEGMENTS = 28;
/** Первые два места заняты постоянно: ореол под курсором и орбиты выбранной заметки. */
const HOVER = 0, CHOSEN = 1, FIRST = 2;
const NEVER = -1e6;

class Pool {
  readonly mesh: Mesh;
  private fields = new Map<string, InstancedBufferAttribute>();
  constructor(shape: BufferGeometry, count: number, sizes: Record<string, number>, vertexShader: string, fragmentShader: string, shared: Shared) {
    const g = new InstancedBufferGeometry();
    g.index = shape.index;
    g.setAttribute('position', shape.getAttribute('position'));
    g.instanceCount = count;
    for (const [name, size] of Object.entries(sizes)) {
      const a = new InstancedBufferAttribute(new Float32Array(count * size).fill(name === 'aStart' ? NEVER : 0), size);
      a.setUsage(DynamicDrawUsage);
      g.setAttribute(name, a);
      this.fields.set(name, a);
    }
    this.mesh = new Mesh(g, new ShaderMaterial({ vertexShader, fragmentShader, uniforms: shared, blending: AdditiveBlending, transparent: true, depthTest: false, depthWrite: false }));
    this.mesh.frustumCulled = false;
  }
  set(i: number, values: Record<string, number | Vector3 | Color>): void {
    for (const [name, v] of Object.entries(values)) {
      const a = this.fields.get(name)!;
      if (typeof v === 'number') a.setX(i, v);
      else if (v instanceof Color) a.setXYZ(i, v.r, v.g, v.b);
      else a.setXYZ(i, v.x, v.y, v.z);
      a.needsUpdate = true;
    }
  }
  stopAll(): void { const a = this.fields.get('aStart')!; a.array.fill(NEVER); a.needsUpdate = true; }
}

function ribbon(): BufferGeometry {
  const pos: number[] = [], index: number[] = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    pos.push(i / SEGMENTS, -1, 0, i / SEGMENTS, 1, 0);
    if (i) { const k = i * 2; index.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  return shape(pos, index);
}

function shape(pos: number[], index: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(index);
  return g;
}

/** Вспышки, волны, ореолы и лучи. Всё живёт на видеокарте: процессор только записывает время старта. */
export class Effects {
  private sprites: Pool;
  private beams: Pool;
  private nextSprite = FIRST;
  private nextBeam = 0;
  private mid: Vector3;

  constructor(private shared: Shared, scratch: Vector3) {
    this.mid = scratch;
    this.sprites = new Pool(shape([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3]), SPRITES,
      { aCenter: 3, aColor: 3, aStart: 1, aLife: 1, aKind: 1, aSize: 1 }, spriteVert, spriteFrag, shared);
    this.beams = new Pool(ribbon(), BEAMS, { aA: 3, aB: 3, aMid: 3, aColor: 3, aStart: 1, aLife: 1, aTravel: 1, aWidth: 1 }, beamVert, beamFrag, shared);
  }
  get meshes(): Mesh[] { return [this.beams.mesh, this.sprites.mesh]; }

  private sprite(kind: Kind, at: Vector3, color: Color, size: number, life: number, delay: number): void {
    this.sprites.set(this.nextSprite, { aCenter: at, aColor: color, aStart: this.shared.uTime.value + delay, aLife: life, aKind: kind, aSize: size });
    this.nextSprite = this.nextSprite + 1 < SPRITES ? this.nextSprite + 1 : FIRST;
  }
  flash(at: Vector3, color: Color, size: number, delay = 0): void { this.sprite(Kind.Flash, at, color, size, 0.75, delay); }
  /** Волна видна и в плоскости экрана, и в плоскости галактики: так она читается как объёмная. */
  shock(at: Vector3, color: Color, size: number, delay = 0): void {
    this.flash(at, color, size * 0.75, delay);
    this.sprite(Kind.Wave, at, color, size, 1.1, delay);
    this.sprite(Kind.FlatWave, at, color, size * 1.7, 1.5, delay + 0.05);
  }
  beam(from: Vector3, to: Vector3, color: Color, o: { delay: number; travel: number; life: number; width: number }): void {
    const m = this.mid.copy(from).add(to).multiplyScalar(0.5);
    m.y += from.distanceTo(to) * 0.22 * (to.y < 0 ? -1 : 1);
    this.beams.set(this.nextBeam, { aA: from, aB: to, aMid: m, aColor: color, aStart: this.shared.uTime.value + o.delay, aLife: o.life, aTravel: o.travel, aWidth: o.width });
    this.nextBeam = (this.nextBeam + 1) % BEAMS;
  }

  hover(at: Vector3 | null, color?: Color, size = 0): void { this.hold(HOVER, Kind.Halo, at, color, size); }
  choose(at: Vector3 | null, color?: Color, size = 0): void { this.hold(CHOSEN, Kind.Orbit, at, color, size); }
  move(hover: Vector3 | null, chosen: Vector3 | null): void {
    if (hover) this.sprites.set(HOVER, { aCenter: hover });
    if (chosen) this.sprites.set(CHOSEN, { aCenter: chosen });
  }
  private hold(slot: number, kind: Kind, at: Vector3 | null, color: Color | undefined, size: number): void {
    if (!at || !color) this.sprites.set(slot, { aStart: NEVER });
    else this.sprites.set(slot, { aCenter: at, aColor: color, aStart: this.shared.uTime.value, aLife: 1e5, aKind: kind, aSize: size });
  }
  clear(): void { this.sprites.stopAll(); this.beams.stopAll(); }
}
