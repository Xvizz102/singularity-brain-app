import assert from 'node:assert/strict';
import { test } from 'vitest';
import { layoutGraph } from '../src/renderer/galaxy/layout';
import type { Graph } from '../src/shared/types';

const base: Graph = {
  center: { id: 'x', title: 'X' },
  categories: [{ id: 'a', title: 'A', color: '#ff0000', count: 3 }],
  nodes: [
    { id: 'n1', title: '1', category: 'a', kind: 'skill' }, { id: 'n2', title: '2', category: 'a', kind: 'skill' },
    { id: 'n3', title: '3', category: 'a', kind: 'section' }, { id: 'n1', title: 'повтор', category: 'a', kind: 'skill' },
    { id: 'n4', title: '4', category: 'нет такой', kind: 'section' },
  ],
  edges: [
    { from: 'n1', to: 'n2' }, { from: 'n2', to: 'n1' }, { from: 'n1', to: 'n1' }, { from: 'n1', to: 'призрак' }, { from: 'n1', to: 'n3' },
  ],
};

test('битые данные не ломают раскладку', () => {
  const l = layoutGraph(base);
  assert.equal(l.nodes.length, 4);
  assert.deepEqual(l.edges, [[0, 1], [0, 2]]);
  assert.equal(l.clusters.length, 2);
  assert.ok(l.nodes.every((n) => n.pos.every(Number.isFinite)));
});

test('в кольцо попадает самая связанная заметка', () => {
  assert.deepEqual(layoutGraph(base).nodes.filter((n) => n.ring).map((n) => n.id), ['n1']);
});

test('пустой граф допустим, раскладка повторяема', () => {
  const empty = layoutGraph({ center: base.center, categories: [], nodes: [], edges: [] });
  assert.ok(Number.isFinite(empty.extent));
  assert.deepEqual(layoutGraph(base).nodes, layoutGraph(base).nodes);
});
