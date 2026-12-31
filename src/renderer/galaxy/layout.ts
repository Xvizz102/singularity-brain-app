import type { Graph, Section, Shape } from './types';

export type Vec3 = [number, number, number];
export type LaidNode = { id: string; title: string; cat: number; pos: Vec3; /** Диаметр вместе со свечением. */ size: number; ring: boolean; sections: Section[] };
export type Cluster = { id: string; title: string; count: number; color: string; center: Vec3; radius: number };
export type Layout = {
  nodes: LaidNode[];
  clusters: Cluster[];
  /** Пары индексов в nodes, без повторов, петель и висячих ссылок. */
  edges: [number, number][];
  neighbors: number[][];
  index: Map<string, number>;
  /** Радиус, в который помещаются все скопления. */
  extent: number;
  form: Form;
};
/** Каркас формы: по нему стоят скопления, звёзды и свет диска, поэтому рукава совпадают. */
export type Form = { shape: Shape; arms: number; r0: number; r1: number; tan: number; phase: number; /** Полутолщина диска. */ thick: number };
/** Угол рукава на расстоянии r. */
export const armAngle = (f: Form, r: number, arm: number) => f.phase + Math.log(Math.max(r, 1) / f.r0) / f.tan + (arm / f.arms) * Math.PI * 2;

export const RING_RADIUS = 43;
const MAX_RING = 14;
const FALLBACK = '#a98bff';

/** Генератор от строки: одна и та же заметка всегда стоит на одном месте. */
export function seeded(key: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function layoutGraph(g: Graph, shape: Shape = 'spiral'): Layout {
  const cats = new Map<string, number>();
  const clusters: Cluster[] = [];
  const addCategory = (id: string, title: string, color: string, count: number) => {
    if (cats.has(id)) return;
    cats.set(id, clusters.length);
    const safe = /^#[0-9a-f]{6}$/i.test(color) ? color : FALLBACK;
    clusters.push({ id, title, color: safe, count, center: [0, 0, 0], radius: 0 });
  };
  for (const c of g.categories) addCategory(c.id, c.title, c.color, c.count);
  // Заметка с неизвестной категорией не должна пропасть со сцены.
  const isPart = (id: string) => id.includes('#');
  for (const n of g.nodes) if (!isPart(n.id)) addCategory(n.category, n.category, FALLBACK, 0);

  const nodes: LaidNode[] = [];
  const index = new Map<string, number>();
  const members: number[][] = clusters.map(() => []);
  for (const n of g.nodes) {
    if (isPart(n.id) || index.has(n.id)) continue;
    const cat = cats.get(n.category)!;
    index.set(n.id, nodes.length);
    members[cat].push(nodes.length);
    nodes.push({ id: n.id, title: n.title, cat, pos: [0, 0, 0], size: 1, ring: false, sections: [...(n.sections ?? [])] });
  }
  // Раздел без своей звезды: он спутник скилла, чей id стоит до решётки.
  for (const n of g.nodes) {
    const cut = n.id.indexOf('#'), home = cut < 0 ? undefined : nodes[index.get(n.id.slice(0, cut)) ?? -1], id = n.id.slice(cut + 1);
    if (home && !home.sections.some((p) => p.id === id)) home.sections.push({ id, title: n.title });
  }
  const own = (id: string) => index.get(id) ?? index.get(id.split('#')[0]);
  clusters.forEach((c, i) => { if (!c.count) c.count = members[i].length; });

  const neighbors: number[][] = nodes.map(() => []);
  const edges: [number, number][] = [];
  const seen = new Set<number>();
  for (const e of g.edges) {
    const a = own(e.from), b = own(e.to);
    if (a === undefined || b === undefined || a === b) continue;
    const key = Math.min(a, b) * nodes.length + Math.max(a, b);
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push([a, b]);
    neighbors[a].push(b);
    neighbors[b].push(a);
  }

  // Когда категорий много, каждая занимает меньше места: иначе центр теряется в огромной галактике.
  const many = clusters.length, tight = many > 10 ? Math.max(Math.min(Math.sqrt(30 / many), 1), 0.72) : Math.min(Math.sqrt(17 / Math.max(many, 1)), 1.5);
  clusters.forEach((c, i) => { c.radius = (5 + 1.7 * Math.cbrt(members[i].length)) * tight; });
  const { form, turn, stretch } = arrangeClusters(shape, clusters);
  const extent = clusters.reduce((m, c) => Math.max(m, Math.hypot(...c.center) + c.radius), RING_RADIUS);

  // Кольцо у чёрной дыры: самая связанная заметка каждой категории.
  const ring = members
    .filter((m) => m.length >= 3)
    .map((m) => m.reduce((best, n) => (neighbors[n].length > neighbors[best].length ? n : best)))
    .sort((a, b) => neighbors[b].length - neighbors[a].length)
    .slice(0, MAX_RING)
    .sort((a, b) => nodes[a].cat - nodes[b].cat);
  ring.forEach((n, i) => {
    const rnd = seeded('ring:' + nodes[n].id);
    const angle = ((i + 0.5) / ring.length) * Math.PI * 2 - Math.PI / 2;
    const r = RING_RADIUS + (rnd() - 0.5) * 6;
    nodes[n].pos = [Math.cos(angle) * r, (rnd() - 0.5) * (shape === 'clusters' || shape === 'elliptical' ? 22 : 10), Math.sin(angle) * r];
    nodes[n].ring = true;
    nodes[n].size = 11;
  });

  // В небольшой базе звёзды крупнее: иначе скопления выглядят пустыми.
  const boost = Math.min(Math.max(Math.sqrt(1500 / Math.max(nodes.length, 1)), 1), nodes.length < 160 ? 3.1 : 2.2);
  for (const n of nodes) {
    if (n.ring) continue;
    const rnd = seeded(n.id);
    const c = clusters[n.cat];
    const u = rnd() * 2 - 1, phi = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const r = c.radius * (0.16 + 0.95 * Math.pow(rnd(), 0.62));
    // Рой вытянут вдоль рукава и сплюснут, как сама галактика.
    const x = Math.cos(phi) * s * r * stretch[0], z = Math.sin(phi) * s * r * stretch[2], co = Math.cos(turn[n.cat]), si = Math.sin(turn[n.cat]);
    n.pos = [c.center[0] + x * co - z * si, c.center[1] + u * r * stretch[1], c.center[2] + x * si + z * co];
    n.size = 1.8 + Math.min(neighbors[index.get(n.id)!].length, 12) * 0.14 + rnd() * 0.65;
    n.size *= boost;
  }
  return { nodes, clusters, edges, neighbors, index, extent, form };
}

/** Ставит скопления на каркас формы. turn: куда вытянут рой, stretch: вдоль, вверх, поперёк. */
function arrangeClusters(shape: Shape, clusters: Cluster[]): { form: Form; turn: number[]; stretch: Vec3 } {
  const form: Form = { shape, arms: 2, r0: 56, r1: 110, tan: 0.25, phase: -0.6, thick: 3.3 };
  const turn = clusters.map(() => 0);
  const rnds = clusters.map((c) => seeded('cat:' + c.id));

  if (shape === 'clusters') {
    // Скопления идут по кругу; дуга каждого пропорциональна его размеру.
    const arc = clusters.reduce((s, c) => s + c.radius * 2 + 5, 0);
    // Две орбиты со сдвигом: так соседям хватает места и под рой, и под подпись.
    const tiers = clusters.length > 7;
    const orbit = Math.max(72, arc / (2 * Math.PI) / (tiers ? 1.12 : 1));
    let at = 0;
    clusters.forEach((c, i) => {
      const rnd = rnds[i], span = ((c.radius * 2 + 5) / Math.max(arc, 1)) * Math.PI * 2, angle = at + span / 2 - Math.PI / 2;
      at += span;
      const r = orbit * (!tiers ? 1 : i % 2 ? 1.16 : 0.86) + (rnd() - 0.5) * 6;
      // Этажи: соседи стоят на разной высоте, и галактика остаётся объёмной с любой стороны.
      const floor = tiers ? [-0.35, 1, 0.4, -1][i % 4] : i % 2 ? 0.7 : -0.5;
      c.center = [Math.cos(angle) * r, floor * orbit * 0.34 + (rnd() - 0.5) * 9, Math.sin(angle) * r];
    });
    form.r1 = orbit * 1.2;
    return { form, turn, stretch: [1, 0.92, 1] };
  }

  if (shape === 'ring') {
    const arc = clusters.reduce((s, c) => s + c.radius * 2 + 2, 0);
    const r = Math.max(84, arc / (2 * Math.PI) / 1.7);
    let at = 0;
    clusters.forEach((c, i) => {
      const rnd = rnds[i], span = ((c.radius * 2 + 2) / Math.max(arc, 1)) * Math.PI * 2, angle = at + span / 2 + 0.4;
      at += span;
      const own = clusters.length > 9 ? r * (i % 2 ? 1.1 : 0.9) : r;
      c.center = [Math.cos(angle) * own, (i % 2 ? 5 : -5) + (rnd() - 0.5) * 5, Math.sin(angle) * own];
      turn[i] = angle + Math.PI / 2;
    });
    Object.assign(form, { r0: r, r1: r * 1.25, thick: 3.6 });
    return { form, turn, stretch: [1.25, 0.65, 0.9] };
  }

  if (shape === 'elliptical' || shape === 'irregular') {
    const ball = shape === 'elliptical', flat = ball ? 0.62 : 0.3;
    const room = clusters.reduce((s, c) => s + (c.radius * 1.55) ** (ball ? 3 : 2), 0);
    const r1 = ball ? Math.max(88, Math.cbrt(room * 2.6 + 48 ** 3)) : Math.max(92, Math.sqrt(room * 1.9 + 50 ** 2));
    clusters.forEach((c, i) => {
      const rnd = rnds[i], f = (i + 0.5) / clusters.length;
      if (ball) {
        const u = 1 - 2 * f, a = i * 2.399963 + 0.5, s = Math.sqrt(1 - u * u), r = 58 + (r1 - 58) * Math.sqrt(rnd());
        c.center = [Math.cos(a) * s * r, u * r * flat, Math.sin(a) * s * r * 0.9];
      } else {
        // Неправильная галактика несимметрична: вещество сбито в сторону.
        const a = rnd() * Math.PI * 2, r = 54 + (r1 - 54) * Math.sqrt(rnd());
        c.center = [Math.cos(a) * r * 1.15 + 16, (rnd() - 0.5) * 34, Math.sin(a) * r * 0.8 - 8];
      }
    });
    settle(clusters, r1 * (ball ? 1.05 : 1.2), flat);
    Object.assign(form, { r1, thick: ball ? 5 : 5.5 });
    return { form, turn, stretch: ball ? [1, 0.92, 1] : [1.15, 0.8, 1.05] };
  }

  // Спирали: категории нанизаны на рукава, соседние по списку стоят рядом.
  const bar = shape === 'barred', queue = clusters.map((_, i) => i);
  if (bar) {
    Object.assign(form, { r0: 74, tan: 0.24, phase: 0.35 });
    // На концах перемычки по скоплению, а у больших баз ещё по одному ближе к центру.
    const spots = clusters.length >= 14 ? [48, -48, 66, -66] : clusters.length >= 6 ? [58, -58] : [];
    spots.forEach((x, k) => {
      const i = queue.shift()!, w = (k < 2 ? 5 : -4) * Math.sign(x);
      clusters[i].center = [Math.cos(form.phase) * x - Math.sin(form.phase) * w, (rnds[i]() - 0.5) * 9, Math.sin(form.phase) * x + Math.cos(form.phase) * w];
      turn[i] = form.phase;
    });
  }
  form.arms = !bar && clusters.length > 30 ? 4 : 2;
  const sin = form.tan / Math.hypot(1, form.tan), step = (i: number) => clusters[i].radius * 1.72 + 2.5;
  const each = queue.reduce((s, i) => s + step(i), 0) / form.arms;
  // Веток мало: они расходятся по всей длине рукавов, а не жмутся к центру.
  const loose = Math.max(1, Math.min(150 / Math.max(each, 1), 2.4));
  let arm = 0, s = 0;
  queue.forEach((i, k) => {
    if (arm < form.arms - 1 && s + step(i) * 0.5 > each) { arm++; s = 0; }
    const c = clusters[i], r = form.r0 + (bar ? c.radius : 0) + (s + step(i) / 2) * loose * sin, angle = armAngle(form, r, arm), out = (k % 2 ? 1 : -1) * c.radius * 0.36;
    s += step(i);
    c.center = [Math.cos(angle) * (r + out), (k % 3 - 1) * 5 + (rnds[i]() - 0.5) * 5, Math.sin(angle) * (r + out)];
    turn[i] = angle + Math.PI / 2 - Math.atan(form.tan);
    form.r1 = Math.max(form.r1, r + c.radius);
  });
  return { form, turn, stretch: [1.32, 0.55, 0.92] };
}

/** Раздвигает скопления, пока они не перестанут налезать друг на друга и на центр. */
function settle(clusters: Cluster[], limit: number, flat: number): void {
  for (let pass = 0; pass < 120; pass++) {
    for (let i = 0; i < clusters.length; i++) {
      const a = clusters[i].center;
      for (let j = i + 1; j < clusters.length; j++) {
        const b = clusters[j].center, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d) || 1;
        const gap = (clusters[i].radius + clusters[j].radius) * 1.08 + 2 - len;
        if (gap > 0) for (let k = 0; k < 3; k++) { const m = (d[k] / len) * gap * 0.5; a[k] -= m; b[k] += m; }
      }
      const wide = Math.hypot(a[0], a[2]) || 1, need = 50 + clusters[i].radius * 0.5;
      const k = wide < need ? need / wide : wide > limit ? limit / wide : 1;
      a[0] *= k; a[2] *= k;
      a[1] = Math.min(Math.max(a[1], -limit * flat), limit * flat);
    }
  }
}
