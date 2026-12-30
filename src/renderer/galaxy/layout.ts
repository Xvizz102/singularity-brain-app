import type { Graph } from './types';

export type Vec3 = [number, number, number];
export type LaidNode = { id: string; title: string; cat: number; pos: Vec3; /** Диаметр вместе со свечением. */ size: number; ring: boolean };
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
};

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

export function layoutGraph(g: Graph): Layout {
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
  for (const n of g.nodes) addCategory(n.category, n.category, FALLBACK, 0);

  const nodes: LaidNode[] = [];
  const index = new Map<string, number>();
  const members: number[][] = clusters.map(() => []);
  for (const n of g.nodes) {
    if (index.has(n.id)) continue;
    const cat = cats.get(n.category)!;
    index.set(n.id, nodes.length);
    members[cat].push(nodes.length);
    nodes.push({ id: n.id, title: n.title, cat, pos: [0, 0, 0], size: 1, ring: false });
  }
  clusters.forEach((c, i) => { if (!c.count) c.count = members[i].length; });

  const neighbors: number[][] = nodes.map(() => []);
  const edges: [number, number][] = [];
  const seen = new Set<number>();
  for (const e of g.edges) {
    const a = index.get(e.from), b = index.get(e.to);
    if (a === undefined || b === undefined || a === b) continue;
    const key = Math.min(a, b) * nodes.length + Math.max(a, b);
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push([a, b]);
    neighbors[a].push(b);
    neighbors[b].push(a);
  }

  // Скопления идут по кругу; дуга каждого пропорциональна его размеру.
  clusters.forEach((c, i) => { c.radius = 5 + 1.7 * Math.cbrt(members[i].length); });
  const arc = clusters.reduce((s, c) => s + c.radius * 2 + 5, 0);
  // Две орбиты со сдвигом: так соседям хватает места и под рой, и под подпись.
  const tiers = clusters.length > 7;
  const orbit = Math.max(72, arc / (2 * Math.PI) / (tiers ? 1.12 : 1));
  let at = 0, extent = RING_RADIUS;
  clusters.forEach((c, i) => {
    const rnd = seeded('cat:' + c.id);
    const span = ((c.radius * 2 + 5) / Math.max(arc, 1)) * Math.PI * 2;
    const angle = at + span / 2 - Math.PI / 2;
    at += span;
    const r = orbit * (!tiers ? 1 : i % 2 ? 1.16 : 0.86) + (rnd() - 0.5) * 6;
    // Этажи: соседи стоят на разной высоте, и галактика остаётся объёмной с любой стороны.
    const floor = tiers ? [-0.35, 1, 0.4, -1][i % 4] : i % 2 ? 0.7 : -0.5;
    c.center = [Math.cos(angle) * r, floor * orbit * 0.34 + (rnd() - 0.5) * 9, Math.sin(angle) * r];
    extent = Math.max(extent, r + c.radius);
  });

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
    nodes[n].pos = [Math.cos(angle) * r, (rnd() - 0.5) * 22, Math.sin(angle) * r];
    nodes[n].ring = true;
    nodes[n].size = 11;
  });

  // В небольшой базе звёзды крупнее: иначе скопления выглядят пустыми.
  const boost = Math.min(Math.max(Math.sqrt(1500 / Math.max(nodes.length, 1)), 1), 2.2);
  for (const n of nodes) {
    if (n.ring) continue;
    const rnd = seeded(n.id);
    const c = clusters[n.cat];
    const u = rnd() * 2 - 1, phi = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const r = c.radius * (0.16 + 0.95 * Math.pow(rnd(), 0.62));
    n.pos = [c.center[0] + Math.cos(phi) * s * r, c.center[1] + u * r * 0.92, c.center[2] + Math.sin(phi) * s * r];
    n.size = 1.8 + Math.min(neighbors[index.get(n.id)!].length, 12) * 0.14 + rnd() * 0.65;
    n.size *= boost;
  }
  return { nodes, clusters, edges, neighbors, index, extent };
}
