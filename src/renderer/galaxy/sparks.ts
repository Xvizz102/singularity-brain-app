import { AdditiveBlending, Color, DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three';
import { quad } from './agents';
import type { Shared } from './build';
import { sparkFrag, sparkVert, trailFrag, trailVert } from './shaders';

/** Одновременно в полёте, на одного агента, в очереди, у камеры. Больше глаз не разбирает. */
export const LIVE = 8, EACH = 2, QUEUE = 16, DESK = 5, HOLD_S = 4;
const SEG = 14, FLAT_S = 1.3;
const AMBER = new Color('#ffb02e');

export type Flight = {
  from: string; to: string; key: string;
  /** Сколько одинаковых вопросов слилось в этот огонёк. */
  n: number; leg: 'out' | 'back' | 'flat'; t: number; time: number; color: Color; a: Vector3; b: Vector3;
};
/** Вопрос человеку: up поднимается к камере, wait ждёт, down возвращается с ответом. */
export type Plea = { id: string; color: Color; leg: 'up' | 'wait' | 'down'; t: number; hold: number; at: Vector3; home: Vector3 };
export type SparkWorld = {
  ship(id: string): { at: Vector3; color: Color } | null;
  /** Корабль или скилл с таким id. */
  target(id: string): { at: Vector3; color: Color } | null;
  /** Огонёк долетел. home: он вернулся к тому, кто спрашивал. */
  arrive(to: string, color: Color, home: boolean): void;
  /** Место у камеры для k-го из n ждущих вопросов. */
  desk(k: number, n: number, out: Vector3): Vector3;
  still(): boolean;
};

/** Огоньки вопросов и ответов. Рисуются по событиям приложения, модель о них не знает. */
export class Sparks {
  readonly live: Flight[] = [];
  readonly queue: { from: string; to: string; key: string; n: number }[] = [];
  readonly pleas = new Map<string, Plea>();
  private heads = quad(LIVE * 2 + DESK, { aAt: 3, aColor: 3, aInfo: 2 });
  private trail = quad((LIVE + DESK) * SEG, { aA: 3, aB: 3, aColor: 3, aFade: 2 });
  readonly meshes: Mesh[];
  private mid = new Vector3(); private p = new Vector3(); private q = new Vector3();

  constructor(shared: Shared, private world: SparkWorld) {
    const common = { uniforms: shared, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending };
    this.meshes = [
      new Mesh(this.trail.geometry, new ShaderMaterial({ ...common, vertexShader: trailVert, fragmentShader: trailFrag, side: DoubleSide })),
      new Mesh(this.heads.geometry, new ShaderMaterial({ ...common, vertexShader: sparkVert, fragmentShader: sparkFrag })),
    ];
    for (const m of this.meshes) m.frustumCulled = false;
  }

  private end(to: string) { return this.world.target(to); }

  ask(from: string, to: string): void {
    if (!this.world.ship(from) || !this.end(to) || to === from) return;
    const key = from + '\n' + to, same = this.live.find((f) => f.key === key && f.leg !== 'back') ?? this.queue.find((f) => f.key === key);
    if (same) { same.n++; return; }
    this.queue.push({ from, to, key, n: 1 });
    // Отставшие вопросы уже никому не интересны: показываем свежие.
    if (this.queue.length > QUEUE) this.queue.shift();
  }

  /** Кто сейчас ждёт человека. Ответили или агент пропал: огонёк возвращается. */
  waiting(ids: string[]): void {
    this.asking = new Set(ids);
    for (const id of ids) this.raise(id);
  }
  /** Вопрос человеку раньше, чем сменилось состояние агента: огонёк ждёт его HOLD_S секунд. */
  raise(id: string, hold = 0): void {
    const old = this.pleas.get(id), ship = this.world.ship(id);
    if (old && old.leg !== 'down') { old.hold = Math.max(old.hold, hold); return; }
    if (!ship || (!old && this.pleas.size >= DESK)) return;
    this.pleas.set(id, { id, color: ship.color.clone(), leg: 'up', t: 0, hold, at: old?.at ?? ship.at.clone(), home: (old?.at ?? ship.at).clone() });
  }
  private asking = new Set<string>();

  clear(): void { this.live.length = this.queue.length = 0; this.pleas.clear(); }

  private launch(still: boolean): void {
    for (let i = 0; i < this.queue.length && this.live.length < LIVE;) {
      const q = this.queue[i], a = this.world.ship(q.from), b = this.end(q.to);
      if (a && b && this.live.filter((f) => f.from === q.from).length >= EACH) { i++; continue; }
      this.queue.splice(i, 1);
      if (!a || !b) continue;
      const f: Flight = { ...q, leg: still ? 'flat' : 'out', t: 0, time: still ? FLAT_S : this.pace(a.at, b.at), color: a.color.clone(), a: a.at.clone(), b: b.at.clone() };
      this.live.push(f);
      if (still) this.world.arrive(f.to, f.color, false);
    }
  }
  private pace(a: Vector3, b: Vector3): number { return Math.min(Math.max(a.distanceTo(b) / 80, 0.65), 1.5) * (this.queue.length > 5 ? 0.65 : 1); }

  /** Точка дуги. Туда летит высоко, обратно низко: так вопрос и ответ не сливаются. */
  private arc(f: Flight, t: number, out: Vector3): Vector3 {
    const back = f.leg === 'back', from = back ? f.b : f.a, to = back ? f.a : f.b, u = 1 - t, m = this.mid.copy(from).add(to).multiplyScalar(0.5);
    const flat = Math.hypot(m.x, m.z);
    if (flat < 44) { const k = 52 / Math.max(flat, 1); m.x = (m.x || 1) * k; m.z *= k; }
    m.y += (6 + from.distanceTo(to) * 0.42) * (back ? 0.35 : 1);
    return out.copy(from).multiplyScalar(u * u).addScaledVector(m, 2 * u * t).addScaledVector(to, t * t);
  }

  step(dt: number): boolean {
    const still = this.world.still();
    this.launch(still);
    for (let i = this.live.length - 1; i >= 0; i--) {
      const f = this.live[i], a = this.world.ship(f.from), b = this.end(f.to);
      if (a) f.a.copy(a.at);
      if (b) f.b.copy(b.at);
      f.t = Math.min(f.t + dt / f.time, 1);
      if (f.t < 1) continue;
      if (f.leg === 'out' && !still && b) {
        this.world.arrive(f.to, f.color, false);
        f.leg = 'back'; f.t = 0; f.time = this.pace(f.a, f.b); f.color.copy(b.color);
      } else {
        if (f.leg === 'back' && a) this.world.arrive(f.from, f.color, true);
        this.live.splice(i, 1);
      }
    }
    for (const p of this.pleas.values()) {
      p.hold -= dt;
      if (p.leg !== 'down' && !this.asking.has(p.id) && (p.hold <= 0 || !this.world.ship(p.id))) { p.leg = 'down'; p.t = 0; p.home.copy(p.at); }
    }
    // Место у камеры освободилось: поднимается тот, кому его не хватило.
    if (this.pleas.size < DESK) for (const id of this.asking) this.raise(id);
    const row = [...this.pleas.values()].filter((p) => p.leg !== 'down');
    for (const p of this.pleas.values()) {
      const ship = this.world.ship(p.id);
      p.t = Math.min(p.t + (still ? 1 : dt / (p.leg === 'up' ? 1.3 : 0.9)), 1);
      const k = p.t * p.t * (3 - 2 * p.t);
      if (p.leg === 'down') {
        if (ship) p.at.lerpVectors(p.home, ship.at, k);
        if (p.t === 1) { this.pleas.delete(p.id); if (ship && !still) this.world.arrive(p.id, AMBER, true); }
        continue;
      }
      this.world.desk(row.indexOf(p), row.length, this.p);
      // Дождавшийся места огонёк переезжает плавно, когда сосед получил ответ.
      if (p.leg === 'up') { p.at.lerpVectors(p.home, this.p, k); if (p.t === 1) p.leg = 'wait'; } else p.at.copy(this.p);
    }
    this.write();
    return this.live.length + this.queue.length + this.pleas.size > 0;
  }

  private write(): void {
    const { heads, trail } = this;
    let n = 0, k = 0;
    const head = (at: Vector3, c: Color, kind: number, power: number) => { heads.fields.aAt.setXYZ(n, at.x, at.y, at.z); heads.fields.aColor.setXYZ(n, c.r, c.g, c.b); heads.fields.aInfo.setXY(n, kind, power); n++; };
    const line = (a: Vector3, b: Vector3, c: Color, fa: number, fb: number) => { trail.fields.aA.setXYZ(k, a.x, a.y, a.z); trail.fields.aB.setXYZ(k, b.x, b.y, b.z); trail.fields.aColor.setXYZ(k, c.r, c.g, c.b); trail.fields.aFade.setXY(k, fa, fb); k++; };
    for (const f of this.live) {
      const big = 1 + Math.min(f.n - 1, 5) * 0.14;
      if (f.leg === 'flat') { const p = Math.sin(Math.PI * Math.min(f.t * 0.75 + 0.25, 1)) * big; head(f.a, f.color, 0, p); head(f.b, f.color, 0, p); continue; }
      const at = (t: number, out: Vector3) => this.arc(f, t * t * (3 - 2 * t), out);
      head(at(f.t, this.p), f.color, f.leg === 'back' ? 1 : 0, big);
      for (let i = 0; i < SEG; i++) {
        const t0 = f.t - (i / SEG) * 0.45, t1 = f.t - ((i + 1) / SEG) * 0.45;
        if (t1 < 0) break;
        line(at(t0, this.p).clone(), at(t1, this.q), f.color, 1.5 * (1 - i / SEG), 1.5 * (1 - (i + 1) / SEG));
      }
    }
    for (const p of this.pleas.values()) {
      head(p.at, AMBER, p.leg === 'down' ? 1 : 2, 1);
      const ship = this.world.ship(p.id);
      // Нить к кораблю: видно, чей это вопрос.
      if (ship && p.leg !== 'down') for (let i = 0; i < SEG; i += 2) { this.p.lerpVectors(p.at, ship.at, i / SEG); this.q.lerpVectors(p.at, ship.at, (i + 1) / SEG); line(this.p, this.q, p.color, 0.34, 0.34); }
    }
    heads.geometry.instanceCount = n; trail.geometry.instanceCount = k;
    for (const f of [...Object.values(heads.fields), ...Object.values(trail.fields)]) f.needsUpdate = true;
  }
}
