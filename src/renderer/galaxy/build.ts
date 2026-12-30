import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, CustomBlending, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  LineSegments, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Points, ShaderMaterial, type IUniform, type Object3D, type Texture,
} from 'three';
import { type Layout, seeded } from './layout';
import { dustFrag, dustVert, edgeFrag, edgeVert, hazeFrag, hazeVert, nodeFrag, nodeVert } from './shaders';

export type Shared = Record<
  'uTime' | 'uScale' | 'uSide' | 'uHoleDepth' | 'uBlend' | 'uMinPx' | 'uMaxPx' | 'uDim' | 'uDpr' | 'uFog' | 'uIntro' | 'uWave'
  | 'uOpenA' | 'uOpenB' | 'uCatA' | 'uCatB', IUniform<number>
> & { tNoise: IUniform<Texture> };

/** На сколько раскрывается скопление под курсором. */
export const OPEN = 0.36;
const NEBULAE = 30;

const CURVE = 10;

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
  build(shared: Shared, swirl: number): Points {
    const g = new BufferGeometry();
    attr(g, 'position', new Float32Array(this.pos), 3);
    attr(g, 'aColor', new Float32Array(this.col), 3);
    attr(g, 'aSize', new Float32Array(this.size), 1);
    attr(g, 'aSeed', new Float32Array(this.seed), 1);
    const m = new Points(g, additive(dustVert, dustFrag, { ...shared, uSwirl: { value: swirl } }));
    m.frustumCulled = false;
    return m;
  }
}

/** Дальние звёзды, не зависят от графа. */
export function buildStars(shared: Shared): Points {
  const rnd = seeded('stars'), cloud = new PointCloud(), c = new Color();
  for (let i = 0; i < 5200; i++) {
    const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u), r = 420 + rnd() * 420;
    c.setHSL(0.68 + rnd() * 0.16, 0.7, 0.72 + rnd() * 0.2);
    cloud.add(Math.cos(a) * s * r, u * r, Math.sin(a) * s * r, c, 0.25 + Math.pow(rnd(), 4) * 1.1, 1.7 + Math.pow(rnd(), 9) * 4, rnd());
  }
  return cloud.build(shared, 0);
}

/** Вещество, которое падает на диск по спирали: проходит и перед дырой, и за ней. Движение считает шейдер. */
export function buildCoreDust(shared: Shared): Points {
  const rnd = seeded('core'), cloud = new PointCloud(), c = new Color();
  for (let i = 0; i < 9000; i++) {
    // Две трети идут рукавами, остальные рассеяны.
    const arm = rnd() < 0.66 ? (Math.floor(rnd() * 3) / 3) * Math.PI * 2 + (rnd() + rnd() - 1) * 0.55 : rnd() * Math.PI * 2;
    c.setHSL(0.74 + rnd() * 0.22, 0.75, 0.74 + rnd() * 0.14);
    cloud.add(arm, rnd() + rnd() + rnd() - 1.5, rnd(), c, 0.3 + rnd() * 0.7, 0.2 + Math.pow(rnd(), 4) * 0.42, rnd());
  }
  return cloud.build(shared, 0.022);
}

type Cloud = { at: readonly number[]; radius: number; color: Color; seed: number; cat: number };
function buildClouds(list: Cloud[], shared: Shared): Mesh {
  const plane = new PlaneGeometry(2, 2), g = new InstancedBufferGeometry();
  g.index = plane.index;
  g.setAttribute('position', plane.getAttribute('position'));
  g.instanceCount = list.length;
  const put = (name: string, size: number, of: (c: Cloud) => number[]) => g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(list.flatMap(of)), size));
  put('aCenter', 3, (k) => [...k.at]); put('aColor', 3, (k) => [k.color.r, k.color.g, k.color.b]);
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
  /** Смещение точки при полном раскрытии её скопления. */
  shift(i: number): readonly [number, number, number];
  /** Обновить яркость точек и линий. wave от 0 до 1 задаёт, когда точка начнёт меняться; from направляет импульсы. */
  setLevels(point: (i: number) => number, edge: (a: number, b: number) => number, wave: (i: number) => number, from: number): void;
};

/** Точки идут подряд: сначала заметки, потом ядра категорий. */
export function buildGraph(l: Layout, shared: Shared): GraphObjects {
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

  const shifts = l.nodes.map((n): [number, number, number] => {
    const c = l.clusters[n.cat].center;
    return n.ring ? [0, 0, 0] : [(n.pos[0] - c[0]) * OPEN, (n.pos[1] - c[1]) * OPEN, (n.pos[2] - c[2]) * OPEN];
  });
  const still: [number, number, number] = [0, 0, 0];
  const shift = (i: number) => shifts[i] ?? still;
  const catOf = (i: number) => (i < l.nodes.length ? l.nodes[i].cat : i - l.nodes.length);

  const pg = new BufferGeometry();
  attr(pg, 'position', pos, 3); attr(pg, 'aColor', col, 3); attr(pg, 'aSize', size, 1); attr(pg, 'aSeed', seed, 1);
  const pFrom = attr(pg, 'aFrom', new Float32Array(total).fill(1), 1);
  const pTo = attr(pg, 'aTo', new Float32Array(total).fill(1), 1);
  const pWave = attr(pg, 'aWave', new Float32Array(total), 1);
  attr(pg, 'aShift', new Float32Array(Array.from({ length: total }, (_, i) => [...shift(i)]).flat()), 3);
  attr(pg, 'aCat', new Float32Array(total).map((_, i) => catOf(i)), 1);
  const material = additive(nodeVert, nodeFrag, shared);
  // Свечение складывается, а сам шар закрывает то, что за ним: альфа здесь только у шара.
  Object.assign(material, { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const points = new Points(pg, material);

  // Линии: лучи от ядра к заметкам, затем связи. Далёкие связи изгибаются к центру.
  const lp: number[] = [], lc: number[] = [], lt: number[] = [], lb: number[] = [], ls: number[] = [], lk: number[] = [];
  const owner: [number, number][] = [];
  const vertex = (p: readonly number[], c: Color, t: number, base: number, a: number, b: number) => {
    lp.push(p[0], p[1], p[2]); lc.push(c.r, c.g, c.b); lt.push(t); lb.push(base); owner.push([a, b]);
    // Конец линии движется вместе со своей заметкой, середина длинной дуги стоит на месте.
    const same = catOf(a) === catOf(b), end = t < 0.5 ? a : b, sa = shift(a), sb = shift(b), w = Math.abs(1 - 2 * t);
    lk.push(catOf(end));
    for (let k = 0; k < 3; k++) ls.push(same ? sa[k] * (1 - t) + sb[k] * t : shift(end)[k] * w);
  };
  l.nodes.forEach((n, i) => {
    const hub = l.nodes.length + n.cat, base = n.ring ? 0.13 : 0.085;
    vertex(l.clusters[n.cat].center, colors[n.cat], 0, base, hub, i);
    vertex(n.pos, colors[n.cat], 1, base, hub, i);
  });
  const mid = [0, 0, 0], prev = [0, 0, 0], cur = [0, 0, 0];
  // Чем больше дальних связей, тем каждая бледнее: общая яркость паутины не растёт с базой.
  const far = l.edges.reduce((s, [a, b]) => s + (l.nodes[a].cat !== l.nodes[b].cat ? 1 : 0), 0);
  const farBase = Math.min(0.13, 0.11 * Math.sqrt(120 / Math.max(far, 1)));
  for (const [a, b] of l.edges) {
    const A = l.nodes[a], B = l.nodes[b], ca = colors[A.cat], cb = colors[B.cat];
    if (A.cat === B.cat && !A.ring && !B.ring) { vertex(A.pos, ca, 0, 0.085, a, b); vertex(B.pos, cb, 1, 0.085, a, b); continue; }
    const fan = Math.max(A.ring ? l.neighbors[a].length : 0, B.ring ? l.neighbors[b].length : 0);
    const base = A.ring && B.ring ? 0.3 : fan ? Math.min(0.13, 0.34 / Math.sqrt(fan)) : farBase;
    for (let k = 0; k < 3; k++) mid[k] = (A.pos[k] + B.pos[k]) * 0.5 * 0.78;
    for (let k = 0; k < 3; k++) prev[k] = A.pos[k];
    for (let s = 1; s <= CURVE; s++) {
      const t = s / CURVE, u = 1 - t;
      for (let k = 0; k < 3; k++) cur[k] = u * u * A.pos[k] + 2 * u * t * mid[k] + t * t * B.pos[k];
      vertex(prev, tmp.lerpColors(ca, cb, (s - 1) / CURVE), (s - 1) / CURVE, base, a, b);
      vertex(cur, tmp.lerpColors(ca, cb, t), t, base, a, b);
      for (let k = 0; k < 3; k++) prev[k] = cur[k];
    }
  }
  const lg = new BufferGeometry();
  attr(lg, 'position', new Float32Array(lp), 3); attr(lg, 'aColor', new Float32Array(lc), 3);
  attr(lg, 'aT', new Float32Array(lt), 1); attr(lg, 'aBase', new Float32Array(lb), 1);
  const eFrom = attr(lg, 'aFrom', new Float32Array(owner.length).fill(1), 1);
  const eTo = attr(lg, 'aTo', new Float32Array(owner.length).fill(1), 1);
  const eWave = attr(lg, 'aWave', new Float32Array(owner.length), 1), eDir = attr(lg, 'aDir', new Float32Array(owner.length).fill(1), 1);
  attr(lg, 'aShift', new Float32Array(ls), 3); attr(lg, 'aCat', new Float32Array(lk), 1);
  const lines = new LineSegments(lg, additive(edgeVert, edgeFrag, shared));

  // Пыль: рой у каждого скопления плюс рассеянный диск между ними. Порядок перемешан, чтобы урезание было равномерным.
  const cloud = new PointCloud(), rnd = seeded('dust'), c = new Color();
  const lilac = new Color('#b9a2ff');
  for (let i = 0; i < 15000; i++) {
    if (l.clusters.length && rnd() < 0.52) {
      const k = Math.floor(rnd() * l.clusters.length), cl = l.clusters[k];
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u), r = cl.radius * (0.2 + 1.7 * Math.pow(rnd(), 0.9));
      c.copy(colors[k]).lerp(warm, rnd() * 0.35);
      cloud.add(cl.center[0] + Math.cos(a) * s * r, cl.center[1] + u * r * 0.9, cl.center[2] + Math.sin(a) * s * r, c, 0.35 + rnd() * 0.75, 0.24 + Math.pow(rnd(), 5) * 0.75, rnd());
    } else {
      const r = 46 + Math.pow(rnd(), 0.7) * l.extent * 1.5, a = rnd() * Math.PI * 2, tall = rnd() < 0.5 ? 0.16 : 0.75;
      c.copy(lilac).lerp(warm, rnd() * 0.7);
      cloud.add(Math.cos(a) * r, (rnd() + rnd() - 1) * r * tall, Math.sin(a) * r, c, 0.2 + rnd() * 0.6, 0.24 + Math.pow(rnd(), 7) * 0.8, rnd());
    }
  }
  const dust = cloud.build(shared, 0);

  const haze = buildClouds(l.clusters.map((k, i) => ({
    at: k.center, radius: k.radius * 2.3, seed: seeded(k.id)(), cat: i,
    color: new Color(colors[i].r ** 2, colors[i].g ** 2, colors[i].b ** 2).multiplyScalar(0.085),
  })), shared);

  for (const o of [haze, dust, lines, points]) { o.frustumCulled = false; group.add(o); }

  return {
    group, dust, haze, shift,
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
