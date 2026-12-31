import { type PerspectiveCamera, Spherical, Vector3 } from 'three';
import type { CameraMode } from './types';

/** Ближе к дыре камера не подходит: луч света там уже идёт внутри области искажения. */
const HOLE_WALL = 37;
const POLE = 0.02;
/** Жёсткость пружины, 1/с: чем меньше, тем дольше и мягче движение. */
const PACE = { hand: 13, flight: 3.4, intro: 1.9, cinema: 1.1 };
type Pace = keyof typeof PACE;

/** Критически затухающая пружина. Решение точное, поэтому путь не зависит от частоты кадров. */
class Spring {
  value: number; goal: number; speed = 0;
  constructor(v = 0) { this.value = this.goal = v; }
  step(dt: number, w: number): void {
    const d = this.value - this.goal, k = this.speed + w * d, e = Math.exp(-w * dt);
    this.value = this.goal + (d + k * dt) * e;
    this.speed = (this.speed - w * k * dt) * e;
  }
  jump(v: number): void { this.value = this.goal = v; this.speed = 0; }
  /** Останов без рывка: скорость остаётся, цель там, где тело само затормозит. */
  brake(w: number): void { this.goal = this.value + this.speed / w; }
  get busy(): boolean { return Math.abs(this.value - this.goal) > 1e-4 * (1 + Math.abs(this.goal)) || Math.abs(this.speed) > 1e-4; }
}

export type RigLimits = { maxRadius: number; extent: number; height: number; tan: number };

/**
 * Камера сцены. Орбита, слежение и кино описаны одинаково: точка, углы, расстояние.
 * Свободная камера хранит место и взгляд, а при смене режима одно пересчитывается в другое, поэтому скачка нет.
 */
export class CameraRig {
  mode: CameraMode = 'orbit';
  sensitivity = 1;
  still = false;
  limits: RigLimits = { maxRadius: 400, extent: 100, height: 800, tan: 0.414 };
  readonly theta = new Spring(); readonly phi = new Spring(1); readonly radius = new Spring(200);
  private tx = new Spring(); private ty = new Spring(); private tz = new Spring();
  private pace: Pace = 'hand';
  /** Дополнительный отход при перелёте: растёт с нуля и сам спадает, поэтому старт мягкий. */
  private arc = new Spring(); private lift = 0;

  private pos = new Vector3(); private velocity = new Vector3();
  private yaw = new Spring(); private pitch = new Spring();
  private px = new Spring(); private py = new Spring(); private pz = new Spring();
  private gliding = false;
  private gear = 1;
  private keys = new Set<string>();
  private stick = { x: 0, y: 0 };
  private spinT = 0; private spinP = 0;
  private spinning = false;
  private clock = 0;
  private a = new Vector3(); private b = new Vector3(); private s = new Spherical();

  constructor(private camera: PerspectiveCamera) {}

  private orbitSprings() { return [this.theta, this.phi, this.radius, this.tx, this.ty, this.tz]; }
  private freeSprings() { return [this.yaw, this.pitch, this.px, this.py, this.pz]; }
  get flying(): boolean { return this.mode === 'free' ? this.gliding : this.pace === 'flight' || this.pace === 'intro'; }
  get goalTarget(): Vector3 { return this.a.set(this.tx.goal, this.ty.goal, this.tz.goal); }
  get position(): Vector3 { return this.camera.position; }

  /** Поставить камеру сразу или долететь до точки. */
  go(position: Vector3, target: Vector3, how: Pace | 'now'): void {
    const d = this.b.copy(position).sub(target);
    this.s.setFromVector3(d);
    this.spinning = false;
    const instant = how === 'now' || this.still;
    if (this.mode === 'free') {
      const yaw = Math.atan2(d.x, d.z), pitch = Math.asin(Math.min(Math.max(-d.y / d.length(), -1), 1));
      const to = [near(yaw, this.yaw.value), pitch, position.x, position.y, position.z];
      const at = [this.yaw.value, this.pitch.value, this.pos.x, this.pos.y, this.pos.z];
      const v = [this.yaw.speed, this.pitch.speed, this.velocity.x, this.velocity.y, this.velocity.z];
      this.freeSprings().forEach((s, i) => { s.value = instant ? to[i] : at[i]; s.speed = instant ? 0 : v[i]; s.goal = to[i]; });
      this.gliding = !instant;
      if (instant) this.pos.copy(position);
      return;
    }
    const to = [near(this.s.theta, this.theta.value), clampPhi(this.s.phi), this.s.radius, target.x, target.y, target.z];
    const springs = this.orbitSprings();
    if (instant) { springs.forEach((s, i) => s.jump(to[i])); this.arc.jump(0); this.lift = 0; this.pace = 'hand'; return; }
    // Камера сначала отходит и только потом опускается к цели, путь получается дугой.
    const way = Math.hypot(target.x - this.tx.value, target.y - this.ty.value, target.z - this.tz.value);
    if (how === 'flight') this.lift = Math.min(way * 0.75, 90);
    springs.forEach((s, i) => { s.goal = to[i]; });
    this.pace = how as Pace;
  }

  /** Ведёт точку вращения за движущейся целью, угол и расстояние остаются за человеком. */
  track(at: Vector3): void {
    if (this.mode === 'free' || this.mode === 'cinema') return;
    this.tx.goal = at.x; this.ty.goal = at.y; this.tz.goal = at.z;
  }

  /** Человек взялся за управление: полёт гаснет там, где застали, без рывка. */
  grab(): void {
    this.spinning = false;
    this.spinT = this.spinP = 0;
    this.gliding = false;
    if (this.pace === 'hand') return;
    this.pace = 'hand';
    for (const s of this.orbitSprings()) s.brake(PACE.hand);
    this.phi.goal = clampPhi(this.phi.goal);
  }

  drag(dx: number, dy: number, dt: number): void {
    if (this.mode === 'free') {
      const k = (2 * this.limits.tan / this.limits.height) * 1.5 * this.sensitivity;
      this.yaw.goal += dx * k;
      this.pitch.goal = Math.min(Math.max(this.pitch.goal + dy * k, -1.54), 1.54);
      return;
    }
    const k = (Math.PI * 2 * 0.55 * this.sensitivity) / this.limits.height;
    this.turn(-dx * k, -dy * k);
    const blend = 1 - Math.exp(-dt / 0.045), per = Math.max(dt, 0.004);
    this.spinT += ((-dx * k) / per - this.spinT) * blend;
    this.spinP += ((-dy * k) / per - this.spinP) * blend;
  }
  /** Отпустили: вращение продолжается по инерции, если рука двигалась. */
  release(idle: number): void {
    this.spinning = !this.still && idle < 0.09 && this.mode !== 'free' && Math.hypot(this.spinT, this.spinP) > 0.05;
    if (this.spinning) { const cap = 5; this.spinT = Math.min(Math.max(this.spinT, -cap), cap); this.spinP = Math.min(Math.max(this.spinP, -cap), cap); }
  }
  turn(dTheta: number, dPhi: number): void {
    if (this.mode === 'free') { this.yaw.goal += dTheta; this.pitch.goal = Math.min(Math.max(this.pitch.goal + dPhi, -1.54), 1.54); return; }
    this.theta.goal += dTheta;
    this.phi.goal = clampPhi(this.phi.goal + dPhi);
  }
  pan(dx: number, dy: number): void {
    if (this.mode === 'free' || this.mode === 'follow') return;
    this.shift(-dx * this.perPixel(), dy * this.perPixel());
  }
  /** x, y отсчитываются в пикселях от точки, вокруг которой вращается камера: она и остаётся под курсором. */
  zoom(factor: number, x = 0, y = 0): void {
    if (this.mode === 'free') return;
    const f = Math.pow(factor, this.sensitivity), was = this.radius.goal, unit = this.perPixel();
    this.radius.goal = this.clampRadius(was * f);
    const real = this.radius.goal / was;
    if (this.mode === 'follow') return;
    if (real < 1) this.shift(x * unit * (1 - real), -y * unit * (1 - real));
    // Отдаляясь, возвращаемся к центру галактики: потеряться нельзя.
    else if (this.radius.goal > this.limits.maxRadius * 0.35) for (const s of [this.tx, this.ty, this.tz]) s.goal /= real;
  }
  private perPixel(): number { return (this.radius.goal * 2 * this.limits.tan) / this.limits.height; }
  private shift(right: number, up: number): void {
    const e = this.camera.matrixWorld.elements;
    this.tx.goal += e[0] * right + e[4] * up; this.ty.goal += e[1] * right + e[5] * up; this.tz.goal += e[2] * right + e[6] * up;
    const len = Math.hypot(this.tx.goal, this.ty.goal, this.tz.goal), max = this.limits.extent;
    if (len > max) for (const s of [this.tx, this.ty, this.tz]) s.goal *= max / len;
  }
  private clampRadius(r: number): number {
    return Math.min(Math.max(r, this.goalTarget.length() < 12 ? HOLE_WALL + 4 : 5), this.limits.maxRadius);
  }

  /** Возвращает множитель скорости для подсказки. */
  shiftGear(up: boolean): number { this.gear = Math.min(Math.max(this.gear * (up ? 1.2 : 1 / 1.2), 0.2), 6); return this.gear; }
  key(code: string, down: boolean): boolean {
    if (!/^(Key[WASDQE]|Shift(Left|Right)|Arrow(Left|Right|Up|Down))$/.test(code)) return false;
    if (down) this.keys.add(code); else this.keys.delete(code);
    if (down && !code.startsWith('Shift')) this.gliding = false;
    return true;
  }
  move(x: number, y: number): void { this.stick = { x, y }; if (x || y) this.gliding = false; }
  letGo(): void { this.keys.clear(); this.move(0, 0); }

  /** back: точка, к которой вернётся орбита после свободного полёта. */
  setMode(next: CameraMode, back: Vector3): void {
    if (next === this.mode) return;
    const was = this.mode;
    this.letGo();
    this.spinning = false;
    this.mode = next;
    if (next === 'free') {
      this.pos.copy(this.camera.position);
      const f = this.camera.getWorldDirection(this.a);
      this.yaw.jump(Math.atan2(-f.x, -f.z));
      this.pitch.jump(Math.asin(Math.min(Math.max(f.y, -1), 1)));
      this.velocity.set(0, 0, 0);
      this.gliding = false;
      this.gear = 1;
    } else if (was === 'free') {
      // Продолжаем смотреть туда же, а точку вращения плавно переводим на место.
      this.arc.jump(0);
      this.lift = 0;
      const d = Math.max(this.pos.distanceTo(back), 5), f = this.camera.getWorldDirection(this.a);
      const at = this.pos.clone().addScaledVector(f, d);
      this.s.setFromVector3(this.b.copy(beforeWall(this.pos)).sub(at));
      [this.s.theta, clampPhi(this.s.phi), this.s.radius, at.x, at.y, at.z].forEach((v, i) => this.orbitSprings()[i].jump(v));
      this.go(this.camera.position.clone(), back.clone(), 'flight');
    }
    if (next === 'cinema') { this.pace = 'cinema'; this.clock = 0; }
    else if (was === 'cinema') { this.pace = 'cinema'; this.grab(); }
  }

  /** Двигает камеру. Возвращает true, пока картинка меняется. */
  step(dt: number, drift: number): boolean {
    return this.mode === 'free' ? this.stepFree(dt) : this.stepOrbit(dt, drift);
  }

  private stepOrbit(dt: number, drift: number): boolean {
    if (this.mode === 'cinema') {
      this.clock += dt;
      const t = this.clock, max = this.limits.maxRadius / 1.35;
      this.theta.goal += dt * 0.085;
      this.phi.goal = 1.42 - 0.62 * Math.sin(t * 0.085 + 0.35);
      this.radius.goal = Math.max(max * (0.70 + 0.26 * Math.cos(t * 0.11)), HOLE_WALL * 1.7);
      for (const s of [this.tx, this.ty, this.tz]) s.goal = 0;
    } else this.theta.goal += drift * dt;
    if (this.spinning) {
      const fade = Math.exp(-dt * 3.6);
      this.turn((this.spinT * (1 - fade)) / 3.6, (this.spinP * (1 - fade)) / 3.6);
      this.spinT *= fade; this.spinP *= fade;
      if (Math.hypot(this.spinT, this.spinP) < 0.01) this.spinning = false;
    }
    const springs = this.orbitSprings(), busy = springs.some((s) => s.busy);
    if (this.still) springs.forEach((s) => s.jump(s.goal)); else springs.forEach((s) => s.step(dt, PACE[this.pace]));
    this.lift *= Math.exp(-dt * 2.6);
    this.arc.goal = this.pace === 'flight' ? this.lift : 0;
    this.arc.step(dt, 4);
    const near = this.lift < 0.3 && Math.abs(this.radius.value - this.radius.goal) < 0.4 && Math.hypot(this.tx.value - this.tx.goal, this.ty.value - this.ty.goal, this.tz.value - this.tz.goal) < 0.25;
    if (near && this.pace !== 'cinema' && Math.abs(this.theta.value - this.theta.goal) < 0.01) this.pace = 'hand';
    const r = Math.max(this.radius.value + this.arc.value, 4), phi = clampPhi(this.phi.value);
    const p = this.camera.position.setFromSphericalCoords(r, phi, this.theta.value);
    this.a.set(this.tx.value, this.ty.value, this.tz.value);
    wall(p.add(this.a));
    this.camera.lookAt(this.a);
    return busy || this.arc.busy || drift !== 0 || this.spinning || this.mode === 'cinema';
  }

  private stepFree(dt: number): boolean {
    const held = (c: string) => (this.keys.has(c) ? 1 : 0);
    const look = 1.5 * dt * this.sensitivity;
    if (held('ArrowLeft') || held('ArrowRight') || held('ArrowUp') || held('ArrowDown')) {
      this.turn((held('ArrowLeft') - held('ArrowRight')) * look, (held('ArrowUp') - held('ArrowDown')) * look);
    }
    let busy = this.yaw.busy || this.pitch.busy || this.gliding;
    if (this.gliding) {
      for (const s of this.freeSprings()) s.step(dt, PACE.flight);
      this.pos.set(this.px.value, this.py.value, this.pz.value);
      this.velocity.set(this.px.speed, this.py.speed, this.pz.speed);
      if (!this.freeSprings().some((s) => Math.abs(s.value - s.goal) > 0.02)) this.gliding = false;
    } else for (const s of [this.yaw, this.pitch]) { if (this.still) s.jump(s.goal); else s.step(dt, 20); }
    this.camera.quaternion.setFromEuler(this.camera.rotation.set(this.pitch.value, this.yaw.value, 0, 'YXZ'));
    if (!this.gliding) {
      const want = this.a.set(held('KeyD') - held('KeyA') + this.stick.x, 0, held('KeyS') - held('KeyW') + this.stick.y);
      if (want.lengthSq() > 1) want.normalize();
      want.applyQuaternion(this.camera.quaternion);
      want.y += held('KeyE') - held('KeyQ');
      const fast = held('ShiftLeft') || held('ShiftRight') ? 3 : 1;
      want.multiplyScalar(30 * this.gear * this.sensitivity * fast);
      const e = this.still ? 0 : Math.exp(-dt * 5);
      // Точный интеграл разгона: путь за секунду одинаков при 60 и 144 кадрах.
      const gap = this.b.copy(this.velocity).sub(want);
      this.pos.addScaledVector(want, dt).addScaledVector(gap, this.still ? 0 : (1 - e) / 5);
      this.velocity.copy(want).addScaledVector(gap, e);
      busy ||= this.velocity.lengthSq() > 1e-3 || want.lengthSq() > 0;
    }
    // Дыра отталкивает, край галактики мягко держит.
    const len = this.pos.length(), far = this.limits.maxRadius;
    if (len < HOLE_WALL) this.pos.multiplyScalar(HOLE_WALL / Math.max(len, 1e-3));
    if (len > far) this.pos.multiplyScalar((far + (len - far) * Math.exp(-dt * 6)) / len);
    this.camera.position.copy(this.pos);
    return busy;
  }
}

const clampPhi = (v: number) => Math.min(Math.max(v, POLE), Math.PI - POLE);
/** Тот же угол, но ближайший к текущему: без лишнего оборота. */
const near = (angle: number, to: number) => angle + Math.round((to - angle) / (Math.PI * 2)) * Math.PI * 2;
/** Плавно выталкивает точку из шара вокруг дыры; снаружи полутора радиусов ничего не меняет. */
function wall(p: Vector3): void {
  const len = p.length(), edge = HOLE_WALL * 1.5;
  if (len < edge) p.multiplyScalar((HOLE_WALL + HOLE_WALL * 0.5 * (len / edge) ** 3) / Math.max(len, 1e-3));
}
/** Обратное к wall: какая точка орбиты оказалась бы здесь после выталкивания. */
function beforeWall(p: Vector3): Vector3 {
  const len = p.length(), edge = HOLE_WALL * 1.5;
  if (len >= edge) return p;
  return p.multiplyScalar((edge * Math.cbrt(Math.max(len - HOLE_WALL, 0) / (HOLE_WALL * 0.5))) / len);
}
