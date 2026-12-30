import { AdditiveBlending, BufferGeometry, Color, BufferAttribute, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3 } from 'three';
import type { Shared } from './build';
import { seeded } from './layout';
import { shipFrag, shipVert, trailFrag, trailVert } from './shaders';
import type { SceneAgent } from './types';

const MAX = 32, TAIL = 36;
/** Длинная очередь сжимается: весь облёт занимает примерно как восемь заметок. */
const CALM = 8;
const TINTS = ['#7fe3ff', '#ffb35c', '#b6ff7a', '#ff8ad0', '#a99bff', '#ffe06a'];

export type Ship = {
  agent: SceneAgent; color: Color; at: Vector3; dir: Vector3;
  /** Последняя прочитанная заметка: рядом с ней корабль ждёт. */
  last: string | null; queue: string[];
  leg: { from: Vector3; bend: Vector3; t: number; time: number; to: string } | null;
  tail: Vector3[]; tailClock: number; show: number; gone: boolean; phase: number; slot: number;
};
export type FleetWorld = {
  /** Место заметки сейчас или null, если её больше нет. */
  note(id: string): Vector3 | null;
  arrive(id: string, color: Color): void;
  still(): boolean;
};

export function quad(count: number, sizes: Record<string, number>): { geometry: InstancedBufferGeometry; fields: Record<string, InstancedBufferAttribute> } {
  const g = new InstancedBufferGeometry(), base = new BufferGeometry(), fields: Record<string, InstancedBufferAttribute> = {};
  base.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setAttribute('position', base.getAttribute('position'));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, size] of Object.entries(sizes)) {
    fields[name] = new InstancedBufferAttribute(new Float32Array(count * size), size);
    fields[name].setUsage(DynamicDrawUsage);
    g.setAttribute(name, fields[name]);
  }
  g.instanceCount = 0;
  return { geometry: g, fields };
}

/** Корабли агентов: летят дугой от заметки к заметке, а в ожидании кружат у последней. */
export class Fleet {
  readonly ships = new Map<string, Ship>();
  private hull = quad(MAX, { aAt: 3, aDir: 3, aColor: 3, aInfo: 2 });
  private trail = quad(MAX * TAIL, { aA: 3, aB: 3, aColor: 3, aFade: 2 });
  readonly meshes: Mesh[];
  private a = new Vector3(); private b = new Vector3();

  constructor(shared: Shared, private world: FleetWorld) {
    const common = { uniforms: shared, transparent: true, depthTest: false, depthWrite: false };
    this.meshes = [
      new Mesh(this.trail.geometry, new ShaderMaterial({ ...common, vertexShader: trailVert, fragmentShader: trailFrag, side: DoubleSide, blending: AdditiveBlending })),
      new Mesh(this.hull.geometry, new ShaderMaterial({ ...common, vertexShader: shipVert, fragmentShader: shipFrag, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })),
    ];
    for (const m of this.meshes) m.frustumCulled = false;
  }

  set(agents: SceneAgent[]): void {
    const wanted = new Set(agents.map((a) => a.id));
    for (const s of this.ships.values()) if (!wanted.has(s.agent.id)) { s.gone = true; s.queue = []; }
    for (const agent of agents) {
      const old = this.ships.get(agent.id), tint = agent.color && /^#[0-9a-f]{6}$/i.test(agent.color) ? agent.color : TINTS[Math.floor(seeded('agent:' + agent.id)() * TINTS.length)];
      if (old) { old.agent = agent; old.gone = false; old.color.set(tint); continue; }
      const slot = this.freeSlot();
      if (slot < 0) continue;
      const parent = agent.parentId ? this.ships.get(agent.parentId) : undefined, phase = seeded('phase:' + agent.id)() * Math.PI * 2;
      const at = parent ? parent.at.clone() : new Vector3(Math.cos(phase) * 14, 6, Math.sin(phase) * 14);
      const ship: Ship = { agent, color: new Color(tint), at, dir: new Vector3(0, 1, 0), last: parent?.last ?? null, queue: [], leg: null, tail: [], tailClock: 0, show: 0, gone: false, phase, slot };
      this.ships.set(agent.id, ship);
    }
  }
  private freeSlot(): number {
    const used = new Set([...this.ships.values()].map((s) => s.slot));
    for (let i = 0; i < MAX; i++) if (!used.has(i)) return i;
    return -1;
  }

  read(id: string, notes: string[]): void {
    const s = this.ships.get(id);
    if (!s || s.gone) return;
    s.queue.push(...notes.filter((n) => this.world.note(n)));
  }

  /** Где кораблю ждать: у своей заметки или на орбите центра. */
  private berth(s: Ship, time: number, out: Vector3): Vector3 {
    const home = s.last ? this.world.note(s.last) : null, still = this.world.still();
    const turn = still ? s.phase : s.phase + time * (s.agent.state === 'done' ? 0.18 : home ? 0.8 : 0.22);
    if (!home) return out.set(Math.cos(turn) * 41, 7 + 5 * Math.sin(turn + s.phase * 3), Math.sin(turn) * 41);
    const r = 5.5 + (s.slot % 3) * 1.6;
    return out.set(home.x + Math.cos(turn) * r, home.y + 2.2 + Math.sin(turn * 1.3 + s.phase) * 1.4, home.z + Math.sin(turn) * r);
  }

  /** Двигает корабли. Возвращает true, пока им есть что делать на экране. */
  step(dt: number, time: number): boolean {
    if (!this.ships.size) { if (this.hull.geometry.instanceCount) this.write(); return false; }
    const still = this.world.still();
    for (const s of [...this.ships.values()]) {
      s.show = still ? (s.gone ? 0 : 1) : Math.min(Math.max(s.show + (s.gone ? -dt / 0.7 : dt / 0.5), 0), 1);
      if (s.gone && s.show <= 0) { this.ships.delete(s.agent.id); continue; }
      if (still) {
        while (s.queue.length) { s.last = s.queue.shift()!; this.world.arrive(s.last, s.color); }
        s.leg = null; s.tail.length = 0;
        this.berth(s, 0, s.at); s.dir.set(0, 1, 0);
        continue;
      }
      const was = this.a.copy(s.at);
      if (!s.leg && s.queue.length) {
        const to = s.queue.shift()!, end = this.world.note(to);
        if (end) {
          const way = s.at.distanceTo(end), rush = Math.min(CALM / (s.queue.length + 1), 1);
          // Дуга поднимается над диском и огибает центр.
          const bend = s.at.clone().add(end).multiplyScalar(0.5);
          const flat = Math.hypot(bend.x, bend.z);
          if (flat < 44) { const k = 58 / Math.max(flat, 1); bend.x = (bend.x || 1) * k; bend.z *= k; }
          bend.y += 5 + way * 0.22;
          s.leg = { from: s.at.clone(), bend, t: 0, time: Math.max(Math.min(Math.max(way / 62, 0.7), 1.9) * rush, 0.2), to };
        }
      }
      if (s.leg) {
        const leg = s.leg, end = this.world.note(leg.to);
        leg.t = Math.min(leg.t + dt / leg.time, 1);
        const t = leg.t * leg.t * (3 - 2 * leg.t), u = 1 - t;
        if (end) s.at.copy(leg.from).multiplyScalar(u * u).addScaledVector(leg.bend, 2 * u * t).addScaledVector(this.b.copy(end).setY(end.y + 1.5), t * t);
        if (leg.t >= 1 || !end) { s.leg = null; if (end) { s.last = leg.to; this.world.arrive(leg.to, s.color); } }
      } else s.at.lerp(this.berth(s, time, this.b), 1 - Math.exp(-dt * 2.4));
      const moved = this.b.copy(s.at).sub(was);
      if (moved.lengthSq() > 1e-7) s.dir.lerp(moved.normalize(), 1 - Math.exp(-dt * 10)).normalize();
      s.tailClock += dt;
      if (s.tailClock > 0.03) { s.tailClock = 0; s.tail.unshift(s.at.clone()); if (s.tail.length > TAIL) s.tail.pop(); }
    }
    this.write();
    return !still || this.ships.size > 0;
  }

  private write(): void {
    const { hull, trail } = this;
    let n = 0, k = 0;
    for (const s of this.ships.values()) {
      const state = s.agent.state === 'needs_you' ? 1 : s.agent.state === 'done' ? 2 : 0;
      hull.fields.aAt.setXYZ(n, s.at.x, s.at.y, s.at.z); hull.fields.aDir.setXYZ(n, s.dir.x, s.dir.y, s.dir.z);
      hull.fields.aColor.setXYZ(n, s.color.r, s.color.g, s.color.b); hull.fields.aInfo.setXY(n, state, s.show);
      n++;
      for (let i = 0; i < s.tail.length; i++) {
        const a = i ? s.tail[i - 1] : s.at, b = s.tail[i];
        trail.fields.aA.setXYZ(k, a.x, a.y, a.z); trail.fields.aB.setXYZ(k, b.x, b.y, b.z);
        trail.fields.aColor.setXYZ(k, s.color.r, s.color.g, s.color.b);
        trail.fields.aFade.setXY(k, (1 - i / TAIL) * s.show, (1 - (i + 1) / TAIL) * s.show);
        k++;
      }
    }
    hull.geometry.instanceCount = n; trail.geometry.instanceCount = k;
    for (const f of [...Object.values(hull.fields), ...Object.values(trail.fields)]) f.needsUpdate = true;
  }
}
