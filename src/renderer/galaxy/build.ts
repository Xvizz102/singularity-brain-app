import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, CustomBlending, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  LineSegments, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Points, ShaderMaterial, type IUniform, type Object3D, type Texture, type Vector3,
} from 'three';
import { armAngle, type Layout, seeded, type Vec3 } from './layout';
import { dustFrag, dustVert, edgeFrag, edgeVert, hazeFrag, hazeVert, nodeFrag, nodeVert } from './shaders';

export type Shared = Record<
  'uTime' | 'uScale' | 'uSide' | 'uHoleDepth' | 'uBlend' | 'uMinPx' | 'uMaxPx' | 'uDim' | 'uDpr' | 'uFog' | 'uIntro' | 'uWave'
  | 'uOpenA' | 'uOpenB' | 'uCatA' | 'uCatB' | 'uMorph' | 'uVeil' | 'uWeb', IUniform<number>
> & { tNoise: IUniform<Texture> };

/** На сколько раскрывается скопление под курсором. */
export const OPEN = 0.36;
const NEBULAE = 30;

/** Сколько звёзд в самой галактике и вокруг центра на полном качестве. */
export const DUST = 44000, CORE_DUST = 9000;

const smooth = (k: number) => k * k * (3 - 2 * k);
/** Та же дуга, что в FLOW из shaders.ts: подписи и клики идут вместе со звёздами. */
export function flow(out: Float32Array | number[], at: number, a: ArrayLike<number>, b: ArrayLike<number>, from: number, wait: number, morph: number): void {
  let k = Math.min(Math.max(morph * 1.8 - wait * 0.8, 0), 1);
  if (k <= 0 || k >= 1) { const s = k <= 0 ? a : b; for (let j = 0; j < 3; j++) out[at + j] = s[from + j]; return; }
  k = smooth(k);
  const ax = a[from], az = a[from + 2], bx = b[from], bz = b[from + 2], ta = Math.atan2(az, ax);
  let d = Math.atan2(bz, bx) - ta;
  d -= Math.PI * 2 * Math.floor(d / (Math.PI * 2) + 0.5);
  const t = ta + d * k, ra = Math.hypot(ax, az), r = (ra + (Math.hypot(bx, bz) - ra) * k) * (1 - 0.16 * Math.sin(Math.PI * k));
  out[at] = Math.cos(t) * r; out[at + 1] = a[from + 1] + (b[from + 1] - a[from + 1]) * k; out[at + 2] = Math.sin(t) * r;
}

function additive(vertexShader: string, fragmentShader: string, uniforms: Record<string, IUniform>): ShaderMaterial {
  return new ShaderMaterial({ vertexShader, fragmentShader, uniforms, blending: AdditiveBlending, transparent: true, depthTest: false, depthWrite: false });
}

function attr(g: BufferGeometry, name: string, data: Float32Array, size: number): BufferAttribute {
  const a = new BufferAttribute(data, size);
  g.setAttribute(name, a);
  return a;
}

export function disposeTree(o: Object3D): void {
  o.traverse((c) => {
    if (c instanceof Mesh || c instanceof Points || c instanceof LineSegments) {
      c.geometry.dispose();
      (c.material as ShaderMaterial).dispose();
    }
  });
}

class PointCloud {
  pos: number[] = []; col: number[] = []; size: number[] = []; seed: number[] = [];
  add(x: number, y: number, z: number, c: Color, k: number, size: number, seed: number) {
    this.pos.push(x, y, z); this.col.push(c.r * k, c.g * k, c.b * k); this.size.push(size); this.seed.push(seed);
  }
  build(uniforms: Record<string, IUniform>, defines: Record<string, string> = {}): Points {
    const g = new BufferGeometry();
    attr(g, 'position', new Float32Array(this.pos), 3);
    attr(g, 'aColor', new Float32Array(this.col), 3);
    attr(g, 'aSize', new Float32Array(this.size), 1);
    attr(g, 'aSeed', new Float32Array(this.seed), 1);
    const m = new Points(g, additive(dustVert, dustFrag, uniforms));
    (m.material as ShaderMaterial).defines = defines;
    m.frustumCulled = false;
    return m;
  }
}

/** Дальние звёзды, не зависят от графа. */
export function buildStars(shared: Shared): Points {
  const rnd = seeded('stars'), cloud = new PointCloud(), c = new Color();
  for (let i = 0; i < 5200; i++) {
    const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u), r = 420 + rnd() * 420;
    // Настоящее небо: большинство звёзд белые, часть голубых и рыжих.
    const tone = rnd();
    c.setHSL(tone < 0.25 ? 0.07 + rnd() * 0.05 : 0.62 + rnd() * 0.1, tone < 0.6 ? 0.75 : 0.3, 0.74 + rnd() * 0.2);
    cloud.add(Math.cos(a) * s * r, u * r, Math.sin(a) * s * r, c, 0.25 + Math.pow(rnd(), 4) * 1.1, 1.7 + Math.pow(rnd(), 9) * 4, rnd());
  }
  return cloud.build(shared);
}

/** Вещество вокруг центра: проходит и перед ним, и за ним. Движение считает шейдер. */
export function buildCoreDust(uniforms: Record<string, IUniform>): Points {
  const rnd = seeded('core'), cloud = new PointCloud(), c = new Color();
  for (let i = 0; i < CORE_DUST; i++) {
    // Две трети идут рукавами, остальные рассеяны.
    const arm = rnd() < 0.66 ? (Math.floor(rnd() * 3) / 3) * Math.PI * 2 + (rnd() + rnd() - 1) * 0.55 : rnd() * Math.PI * 2;
    c.setHSL(0.74 + rnd() * 0.22, 0.75, 0.74 + rnd() * 0.14);
    cloud.add(arm, rnd() + rnd() + rnd() - 1.5, rnd(), c, 0.3 + rnd() * 0.7, 0.2 + Math.pow(rnd(), 4) * 0.42, rnd());
  }
  return cloud.build(uniforms, { FALLS: '1' });
}

type Cloud = { at: readonly number[]; radius: number; color: Color; seed: number; cat: number };
function buildClouds(list: Cloud[], shared: Shared): Mesh {
  const plane = new PlaneGeometry(2, 2), g = new InstancedBufferGeometry();
  g.index = plane.index;
  g.setAttribute('position', plane.getAttribute('position'));
  g.instanceCount = list.length;
  const put = (name: string, size: number, of: (c: Cloud) => number[]) => g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(list.flatMap(of)), size));
  put('aCenter', 3, (k) => [...k.at]); put('aNext', 3, (k) => [...k.at]); put('aWait', 1, () => [0]); put('aColor', 3, (k) => [k.color.r, k.color.g, k.color.b]);
  put('aRadius', 1, (k) => [k.radius]); put('aSeed', 1, (k) => [k.seed]); put('aCat', 1, (k) => [k.cat]);
  const m = new Mesh(g, additive(hazeVert, hazeFrag, shared));
  m.frustumCulled = false;
  return m;
}

/** Туманность в несколько слоёв: ближние облака при облёте смещаются сильнее дальних. */
export function buildNebula(shared: Shared): Mesh {
  const rnd = seeded('nebula'), tints = ['#5a22ff', '#2438ff', '#b32bff', '#7a1fd6', '#ff3fae'].map((h) => new Color(h));
  return buildClouds(Array.from({ length: NEBULAE }, (_, i) => {
    const u = rnd() * 2 - 1, a = i * 2.399963, s = Math.sqrt(1 - u * u), r = [75, 150, 260, 380][i % 4] * (0.85 + rnd() * 0.4);
    return { at: [Math.cos(a) * s * r, u * r * 0.75, Math.sin(a) * s * r], radius: r * (0.55 + rnd() * 0.35), color: tints[i % 5].clone().multiplyScalar(0.016 + rnd() * 0.02), seed: rnd(), cat: -9 };
  }), shared);
}

export type GraphObjects = {
  group: Group;
  dust: Points;
  haze: Mesh;
  /** Перетекание в новую раскладку того же графа. Прерванное превращение продолжается с видимого места. */
  morph(next: Layout): void;
  /** Где точка сейчас, без раскрытия скопления. */
  place(i: number, out: Vector3): Vector3;
  /** Смещение точки при полном раскрытии её скопления. */
  shift(i: number): readonly [number, number, number];
  /** Обновить яркость точек и линий. wave от 0 до 1 задаёт, когда точка начнёт меняться; from направляет импульсы. */
  setLevels(point: (i: number) => number, edge: (a: number, b: number) => number, wave: (i: number) => number, from: number): void;
};

/** Точки идут подряд: сначала заметки, потом ядра категорий. */
export function buildGraph(first: Layout, shared: Shared): GraphObjects {
  const l = first;
  const group = new Group();
  const colors = l.clusters.map((c) => new Color(c.color));
  const warm = new Color('#ffe3f4'), tmp = new Color();

  const total = l.nodes.length + l.clusters.length;
  const pos = new Float32Array(total * 3), col = new Float32Array(total * 3);
  const size = new Float32Array(total), seed = new Float32Array(total);
  const put = (i: number, p: readonly number[], c: Color, s: number, sd: number) => {
    pos.set(p, i * 3); col.set([c.r, c.g, c.b], i * 3); size[i] = s; seed[i] = sd;
  };
  l.nodes.forEach((n, i) => {
    const r = seeded(n.id)();
    tmp.copy(colors[n.cat]).lerp(warm, n.ring ? 0.38 : 0.12 + r * 0.22);
    put(i, n.pos, tmp, n.size, r);
  });
  l.clusters.forEach((c, i) => put(l.nodes.length + i, c.center, tmp.copy(colors[i]).lerp(warm, 0.35), 8.5, i / l.clusters.length));

  const shiftsOf = (from: Layout) => from.nodes.map((n): Vec3 => {
    const c = from.clusters[n.cat].center;
    return n.ring ? [0, 0, 0] : [(n.pos[0] - c[0]) * OPEN, (n.pos[1] - c[1]) * OPEN, (n.pos[2] - c[2]) * OPEN];
  });
  let shifts = shiftsOf(l);
  const still: [number, number, number] = [0, 0, 0];
  const shift = (i: number) => shifts[i] ?? still;
  const catOf = (i: number) => (i < l.nodes.length ? l.nodes[i].cat : i - l.nodes.length);

  const pg = new BufferGeometry();
  const pNow = attr(pg, 'position', pos, 3), pNext = attr(pg, 'aNext', pos.slice(), 3), pWait = attr(pg, 'aWait', new Float32Array(total), 1);
  attr(pg, 'aColor', col, 3); attr(pg, 'aSize', size, 1); attr(pg, 'aSeed', seed, 1);
  const pFrom = attr(pg, 'aFrom', new Float32Array(total).fill(1), 1);
  const pTo = attr(pg, 'aTo', new Float32Array(total).fill(1), 1);
  const pWave = attr(pg, 'aWave', new Float32Array(total), 1);
  const pShift = attr(pg, 'aShift', new Float32Array(Array.from({ length: total }, (_, i) => [...shift(i)]).flat()), 3);
  attr(pg, 'aCat', new Float32Array(total).map((_, i) => catOf(i)), 1);
  const material = additive(nodeVert, nodeFrag, shared);
  // Свечение складывается, а сам шар закрывает то, что за ним: альфа здесь только у шара.
  Object.assign(material, { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const points = new Points(pg, material);

  // Линии: лучи от ядра к заметкам, затем связи. Далёкие связи изгибаются к центру.
  const far = l.edges.reduce((s, [a, b]) => s + (l.nodes[a].cat !== l.nodes[b].cat ? 1 : 0), 0);
  const CURVE = l.edges.length > 3000 ? 6 : 10;
  const lc: number[] = [], line: number[] = [], lk: number[] = [];
  const owner: [number, number][] = [];
  const vertex = (c: Color, t: number, base: number, bend: number, a: number, b: number) => {
    lc.push(c.r, c.g, c.b); line.push(t, base, bend); owner.push([a, b]); lk.push(catOf(t < 0.5 ? a : b));
  };
  l.nodes.forEach((n, i) => {
    const hub = l.nodes.length + n.cat, base = n.ring ? 0.13 : 0.085;
    vertex(colors[n.cat], 0, base, 0, hub, i);
    vertex(colors[n.cat], 1, base, 0, hub, i);
  });
  // Чем больше дальних связей, тем каждая бледнее: общая яркость паутины не растёт с базой.
  const farBase = Math.min(0.13, 0.11 * Math.sqrt(120 / Math.max(far, 1)));
  for (const [a, b] of l.edges) {
    const A = l.nodes[a], B = l.nodes[b], ca = colors[A.cat], cb = colors[B.cat];
    if (A.cat === B.cat && !A.ring && !B.ring) { vertex(ca, 0, 0.085, 0, a, b); vertex(cb, 1, 0.085, 0, a, b); continue; }
    const fan = Math.max(A.ring ? l.neighbors[a].length : 0, B.ring ? l.neighbors[b].length : 0);
    const base = A.ring && B.ring ? 0.3 : fan ? Math.min(0.13, 0.34 / Math.sqrt(fan)) : farBase;
    for (let s = 1; s <= CURVE; s++) for (const t of [(s - 1) / CURVE, s / CURVE]) vertex(tmp.lerpColors(ca, cb, t), t, base, 1, a, b);
  }
  const count = owner.length, lg = new BufferGeometry();
  const triple = (name: string) => attr(lg, name, new Float32Array(count * 3), 3);
  const eA = triple('position'), eANext = triple('aNext'), eB = triple('aEnd'), eBNext = triple('aEndNext'), eShift = triple('aShift');
  const eWaits = attr(lg, 'aWaits', new Float32Array(count * 2), 2);
  /** Концы линий берутся из точек, поэтому не могут от них отстать. */
  const tieLines = () => {
    const now = pNow.array, next = pNext.array, wait = pWait.array;
    const put3 = (to: BufferAttribute, i: number, from: ArrayLike<number>, k: number) => { const t = to.array; t[i * 3] = from[k * 3]; t[i * 3 + 1] = from[k * 3 + 1]; t[i * 3 + 2] = from[k * 3 + 2]; };
    for (let i = 0; i < count; i++) {
      const [a, b] = owner[i], t = line[i * 3];
      put3(eA, i, now, a); put3(eANext, i, next, a); put3(eB, i, now, b); put3(eBNext, i, next, b);
      eWaits.array[i * 2] = wait[a]; eWaits.array[i * 2 + 1] = wait[b];
      // Конец линии движется вместе со своей заметкой, середина длинной дуги стоит на месте.
      const same = catOf(a) === catOf(b), sa = shift(a), sb = shift(b), end = t < 0.5 ? sa : sb, w = Math.abs(1 - 2 * t);
      for (let k = 0; k < 3; k++) eShift.array[i * 3 + k] = same ? sa[k] * (1 - t) + sb[k] * t : end[k] * w;
    }
    for (const x of [eA, eANext, eB, eBNext, eShift, eWaits]) x.needsUpdate = true;
  };
  tieLines();
  attr(lg, 'aColor', new Float32Array(lc), 3); attr(lg, 'aLine', new Float32Array(line), 3);
  const eFrom = attr(lg, 'aFrom', new Float32Array(count).fill(1), 1);
  const eTo = attr(lg, 'aTo', new Float32Array(count).fill(1), 1);
  const eWave = attr(lg, 'aWave', new Float32Array(count), 1), eDir = attr(lg, 'aDir', new Float32Array(count).fill(1), 1);
  attr(lg, 'aCat', new Float32Array(lk), 1);
  const lines = new LineSegments(lg, additive(edgeVert, edgeFrag, shared));

  // Звёзды галактики. Порядок перемешан, чтобы урезание на слабых машинах было равномерным.
  const stars = scatter(l, colors), cloud = new BufferGeometry(), rnd = seeded('dust');
  const dNow = attr(cloud, 'position', stars.pos, 3), dNext = attr(cloud, 'aNext', stars.pos.slice(), 3);
  const dCol = attr(cloud, 'aColor', stars.col, 3), dTint = attr(cloud, 'aTint', stars.col.slice(), 3), dWait = attr(cloud, 'aWait', new Float32Array(DUST), 1);
  attr(cloud, 'aSize', new Float32Array(DUST).map(() => 0.22 + Math.pow(rnd(), 6) * 0.85), 1);
  attr(cloud, 'aSeed', new Float32Array(DUST).map(() => rnd()), 1);
  const dust = new Points(cloud, additive(dustVert, dustFrag, shared));
  (dust.material as ShaderMaterial).defines = { FLOWS: '1' };

  const haze = buildClouds(l.clusters.map((k, i) => ({
    at: k.center, radius: k.radius * 2.3, seed: seeded(k.id)(), cat: i,
    color: new Color(colors[i].r ** 2, colors[i].g ** 2, colors[i].b ** 2).multiplyScalar(0.085),
  })), shared);

  for (const o of [haze, dust, lines, points]) { o.frustumCulled = false; group.add(o); }

  const hNow = haze.geometry.getAttribute('aCenter') as BufferAttribute, hNext = haze.geometry.getAttribute('aNext') as BufferAttribute, hWait = haze.geometry.getAttribute('aWait') as BufferAttribute;
  /** Видимое место становится началом нового пути. */
  const restart = (now: BufferAttribute, next: BufferAttribute, wait: BufferAttribute, to: ArrayLike<number>, extent: number, seedOf: (i: number) => number) => {
    const a = now.array as Float32Array, b = next.array as Float32Array, w = wait.array as Float32Array, m = shared.uMorph.value;
    for (let i = 0; i < w.length; i++) {
      flow(a, i * 3, a, b, i * 3, w[i], m);
      w[i] = Math.min((Math.hypot(a[i * 3], a[i * 3 + 2]) / extent) * 0.6 + seedOf(i) * 0.4, 1);
    }
    b.set(to);
    now.needsUpdate = next.needsUpdate = wait.needsUpdate = true;
  };

  const spot = [0, 0, 0];
  return {
    group, dust, haze, shift,
    place(i, out) {
      flow(spot, 0, pNow.array, pNext.array, i * 3, pWait.array[i], shared.uMorph.value);
      return out.fromArray(spot);
    },
    morph(next) {
      const seedOf = (i: number) => seed[i], old = shifts, m = shared.uMorph.value, open = (i: number) => { const c = catOf(i); return c === shared.uCatA.value ? shared.uOpenA.value : c === shared.uCatB.value ? shared.uOpenB.value : 0; };
      restart(pNow, pNext, pWait, [...next.nodes.map((n) => n.pos), ...next.clusters.map((c) => c.center)].flat(), next.extent, seedOf);
      shifts = shiftsOf(next);
      // Раскрытое скопление не должно дёрнуться: разница раскрытий уходит в начало пути.
      for (let i = 0; i < l.nodes.length; i++) for (let k = 0, o = open(i); k < 3; k++) { if (o) pNow.array[i * 3 + k] += o * (old[i][k] - shifts[i][k]); pShift.array[i * 3 + k] = shifts[i][k]; }
      pShift.needsUpdate = true;
      tieLines();
      const to = scatter(next, colors), a = dCol.array, b = dTint.array;
      for (let i = 0; i < DUST; i++) {
        const k = Math.min(Math.max((Math.min(Math.max(m * 1.8 - dWait.array[i] * 0.8, 0), 1) - 0.15) / 0.7, 0), 1), s = smooth(k);
        for (let j = i * 3; j < i * 3 + 3; j++) a[j] += (b[j] - a[j]) * s;
      }
      dTint.array.set(to.col);
      dCol.needsUpdate = dTint.needsUpdate = true;
      const seeds = cloud.getAttribute('aSeed').array;
      restart(dNow, dNext, dWait, to.pos, next.extent, (i) => seeds[i]);
      restart(hNow, hNext, hWait, next.clusters.flatMap((c) => c.center), next.extent, (i) => seed[l.nodes.length + i]);
      shared.uMorph.value = 0;
    },
    setLevels(point, edge, wave, from) {
      const blend = shared.uBlend.value, spread = shared.uWave.value;
      const step = (was: BufferAttribute, to: BufferAttribute, delay: BufferAttribute, next: (i: number) => number, when: (i: number) => number) => {
        const f = was.array as Float32Array, t = to.array as Float32Array, w = delay.array as Float32Array;
        for (let i = 0; i < f.length; i++) {
          // Та же формула, что в шейдере: прерванный переход продолжается с видимой яркости.
          f[i] += (t[i] - f[i]) * Math.min(Math.max(blend * (1 + spread) - w[i] * spread, 0), 1);
          t[i] = next(i);
          w[i] = when(i);
        }
        was.needsUpdate = to.needsUpdate = delay.needsUpdate = true;
      };
      const reach = Array.from({ length: total }, (_, i) => wave(i));
      step(pFrom, pTo, pWave, point, (i) => reach[i]);
      step(eFrom, eTo, eWave, (i) => edge(owner[i][0], owner[i][1]), (i) => Math.max(reach[owner[i][0]], reach[owner[i][1]]) * 0.8);
      const d = eDir.array as Float32Array;
      for (let i = 0; i < d.length; i++) d[i] = owner[i][1] === from ? -1 : 1;
      eDir.needsUpdate = true;
    },
  };
}

const YOUNG = ['#8fb8ff', '#a9ccff', '#d6e6ff', '#7aa4ff'].map((h) => new Color(h)), OLD = ['#ffd9a6', '#ffc27a', '#ffb06a', '#fff0d8'].map((h) => new Color(h)), BIRTH = new Color('#ff5a92');

/** Где стоит каждая звезда при этой форме. Номер звезды постоянен, поэтому формы перетекают одна в другую. */
function scatter(l: Layout, colors: Color[]): { pos: Float32Array; col: Float32Array } {
  const pos = new Float32Array(DUST * 3), col = new Float32Array(DUST * 3), rnd = seeded('stars-of-form'), lot = seeded('roles'), c = new Color(), warm = new Color('#ffe3f4'), lilac = new Color('#b9a2ff');
  const f = l.form, { shape } = f, R = Math.max(l.extent, f.r1);
  const bell = () => (rnd() + rnd() + rnd() + rnd() - 2) * 0.86;
  const from = (list: Color[]) => c.copy(list[Math.floor(rnd() * list.length)]);
  const swarmShare = shape === 'clusters' ? 0.42 : 0.17, bulgeShare = { spiral: 0.13, barred: 0.13, ring: 0.16, irregular: 0.05, elliptical: 0.78, clusters: 0 }[shape];
  let x = 0, y = 0, z = 0;
  const polar = (r: number, a: number, h: number) => { x = Math.cos(a) * r; y = h; z = Math.sin(a) * r; };
  for (let i = 0; i < DUST; i++) {
    const role = lot(), pick = lot();
    let k = 0.25 + rnd() * 0.6;
    if (l.clusters.length && role < swarmShare) {
      const j = Math.floor(pick * l.clusters.length), cl = l.clusters[j], u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u), r = cl.radius * (0.2 + 1.7 * Math.pow(rnd(), 0.9));
      // Фон скопления бледнее его скиллов: цвет и блеск остаются за настоящими звёздами.
      c.copy(colors[j]).lerp(warm, 0.25 + rnd() * 0.4);
      x = cl.center[0] + Math.cos(a) * s * r; y = cl.center[1] + u * r * (shape === 'clusters' ? 0.9 : 0.6); z = cl.center[2] + Math.sin(a) * s * r;
    } else if (shape === 'clusters') {
      const r = 46 + Math.pow(rnd(), 0.7) * R * 1.5;
      polar(r, rnd() * Math.PI * 2, (rnd() + rnd() - 1) * r * (rnd() < 0.5 ? 0.16 : 0.75));
      c.copy(lilac).lerp(warm, rnd() * 0.7);
      // Звёзд у этой формы нужно меньше, лишние гаснут.
      k = rnd() < 0.4 ? 0.2 + rnd() * 0.6 : 0;
    } else if (role < swarmShare + bulgeShare) {
      // Балдж и эллиптическая: старые жёлтые звёзды, плотность быстро падает от центра.
      const ball = shape === 'elliptical', u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      const r = ball ? 24 + R * 1.35 * Math.pow(rnd(), 2.1) : 22 + 40 * Math.pow(rnd(), 2.2);
      x = Math.cos(a) * s * r; y = u * r * (ball ? 0.64 : 0.6); z = Math.sin(a) * s * r * (ball ? 0.92 : 1);
      from(OLD); k *= ball ? 0.95 : 0.85;
    } else if (role > 0.965) {
      // Гало: шаровые скопления далеко над диском и под ним.
      const g = Math.floor(rnd() * 26), own = seeded('globular:' + g), u = own() * 2 - 1, a = own() * Math.PI * 2, s = Math.sqrt(1 - u * u), r = 58 + own() * R * 0.9, w = 2.6 * Math.pow(rnd(), 1.6);
      const t = rnd() * 2 - 1, b = rnd() * Math.PI * 2, q = Math.sqrt(1 - t * t);
      x = Math.cos(a) * s * r + Math.cos(b) * q * w; y = u * r * 0.8 + t * w; z = Math.sin(a) * s * r + Math.sin(b) * q * w;
      from(OLD); k *= 0.8;
    } else if (role > 0.92 || shape === 'elliptical') {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u), r = 40 + R * 1.5 * rnd();
      x = Math.cos(a) * s * r; y = u * r * 0.7; z = Math.sin(a) * s * r;
      from(OLD); k *= 0.45;
    } else if (shape === 'ring') {
      const inRing = rnd() < 0.84, w = f.r0 * 0.115;
      if (inRing) { const a = rnd() * Math.PI * 2; polar(f.r0 * (1 + 0.045 * Math.sin(a * 2 + 0.6)) + bell() * w * 1.5, a, bell() * f.thick * 0.7); from(YOUNG); k *= 1.1; }
      else { const spoke = (Math.floor(rnd() * 11) / 11) * Math.PI * 2 + bell() * 0.07, r = 40 + rnd() * (f.r0 - 46); polar(r, spoke + r * 0.004, bell() * 3); from(OLD); k *= 0.7; }
    } else if (shape === 'irregular') {
      const cl = l.clusters[Math.floor(pick * l.clusters.length)], r = (cl?.radius ?? 20) * 2.6 * Math.sqrt(rnd()), a = rnd() * Math.PI * 2;
      x = (cl?.center[0] ?? 0) + Math.cos(a) * r + bell() * 14; y = (cl?.center[1] ?? 0) * 0.55 + bell() * f.thick; z = (cl?.center[2] ?? 0) + Math.sin(a) * r + bell() * 14;
      if (rnd() < 0.72) from(YOUNG); else { from(OLD); k *= 0.7; }
    } else {
      // Диск спирали: молодые и яркие звёзды теснятся в рукавах, старые разлиты между ними.
      const bar = shape === 'barred';
      if (bar && rnd() < 0.17) {
        const u = (rnd() * 2 - 1) * f.r0 * 0.96, w = bell() * (8 - Math.abs(u) * 0.04), co = Math.cos(f.phase), si = Math.sin(f.phase);
        x = co * u - si * w; y = bell() * 4; z = si * u + co * w; from(OLD);
      } else {
        const inner = bar ? f.r0 * 0.94 : 30, r = inner + (f.r1 * 1.22 - inner) * Math.pow(rnd(), 0.85), arm = Math.floor(rnd() * f.arms), young = rnd() < 0.74;
        const wide = (4.5 + r * 0.052) * (young ? 0.75 : 2.6), across = bell() * wide, tilt = f.tan / Math.hypot(1, f.tan);
        polar(r, armAngle(f, r, arm) + across / (r * tilt), bell() * f.thick * (young ? 0.45 : 1));
        if (young) { from(YOUNG); if (rnd() < 0.055) c.copy(BIRTH); k *= 1.12; } else { from(OLD); k *= 0.62; }
      }
    }
    // Центр остаётся пустым: звёзды внутри него закрыли бы дыру.
    const near = Math.hypot(x, y, z);
    if (near < 26) { const m = 26 / Math.max(near, 1e-3); x *= m; y *= m; z *= m; }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k;
  }
  return { pos, col };
}
