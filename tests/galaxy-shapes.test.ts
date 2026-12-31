import assert from 'node:assert/strict';
import { test } from 'vitest';
import { flow } from '../src/renderer/galaxy/build';
import { layoutGraph } from '../src/renderer/galaxy/layout';
import type { Graph, Shape } from '../src/renderer/galaxy/types';

const SHAPES: Shape[] = ['spiral', 'barred', 'elliptical', 'ring', 'irregular', 'clusters'];
const make = (cats: number, notes: number): Graph => ({
  center: { id: 'c', title: 'c' },
  categories: Array.from({ length: cats }, (_, i) => ({ id: 'k' + i, title: 'k' + i, color: '#aabbcc', count: 0 })),
  nodes: Array.from({ length: notes }, (_, i) => ({ id: 'n' + i, title: 'n' + i, category: 'k' + (i % cats), kind: 'skill' as const })),
  edges: Array.from({ length: notes }, (_, i) => ({ from: 'n' + i, to: 'n' + ((i * 7 + 3) % notes) })),
});

test('каждая форма ставит скопления отдельно друг от друга и вне центра', () => {
  for (const shape of SHAPES) for (const [cats, notes] of [[1, 5], [7, 90], [23, 340], [60, 3000]]) {
    const l = layoutGraph(make(cats, notes), shape);
    assert.ok(l.nodes.every((n) => n.pos.every(Number.isFinite)), shape);
    assert.ok(l.extent < 330, `${shape} ${cats}: ${l.extent}`);
    for (const [i, a] of l.clusters.entries()) {
      assert.ok(Math.hypot(...a.center) > 36, `${shape} ${cats}: скопление ${i} в центре`);
      for (const b of l.clusters.slice(i + 1)) {
        const gap = Math.hypot(a.center[0] - b.center[0], a.center[1] - b.center[1], a.center[2] - b.center[2]) / (a.radius + b.radius);
        assert.ok(gap > 0.62, `${shape} ${cats}: ${a.id} и ${b.id} ${gap.toFixed(2)}`);
      }
    }
  }
});
test('порядок заметок не зависит от формы, раскладка повторяема', () => {
  const g = make(23, 340), base = layoutGraph(g, 'spiral');
  for (const s of SHAPES) assert.deepEqual(layoutGraph(g, s).nodes.map((n) => [n.id, n.size]), base.nodes.map((n) => [n.id, n.size]));
  assert.deepEqual(layoutGraph(g, 'irregular'), layoutGraph(g, 'irregular'));
});
test('перетекание начинается и кончается точно на месте и нигде не прыгает', () => {
  const a = [60, 4, -20], b = [-80, -9, 35], p = [0, 0, 0], was = [...a];
  for (const wait of [0, 0.5, 1]) {
    flow(p, 0, a, b, 0, wait, 0); assert.deepEqual(p, a);
    flow(p, 0, a, b, 0, wait, 1); assert.deepEqual(p, b);
    was.splice(0, 3, ...a);
    for (let i = 1; i <= 360; i++) { flow(p, 0, a, b, 0, wait, i / 360); assert.ok(Math.hypot(p[0] - was[0], p[1] - was[1], p[2] - was[2]) < 4); was.splice(0, 3, ...p); }
  }
});
