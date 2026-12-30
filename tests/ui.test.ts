import { describe, expect, it } from 'vitest';
import { errorKind, NO_KEY } from '../src/chat/errors';
import { fitHome } from '../src/renderer/galaxy/fit';
import { layoutGraph } from '../src/renderer/galaxy/layout';
import type { Graph } from '../src/shared/types';

describe('вид ошибки', () => {
  it('отличает ключ, вход, лимит и сеть', () => {
    expect(errorKind('openai', new Error(NO_KEY))).toBe('no-key');
    expect(errorKind('anthropic', Object.assign(new Error('x'), { status: 401 }))).toBe('bad-key');
    expect(errorKind('gemini', new Error('API key not valid. Please pass a valid API key.'))).toBe('bad-key');
    expect(errorKind('openrouter', new Error('OpenRouter ответил 401'))).toBe('bad-key');
    expect(errorKind('claude-code', new Error('Claude Code: Invalid API key · Please run /login'))).toBe('claude-login');
    expect(errorKind('claude-code', new Error('Claude Code не найден. Установите его'))).toBe('no-claude');
    expect(errorKind('ollama', new Error('Ollama не отвечает. Запустите её'))).toBe('no-ollama');
    expect(errorKind('openai', Object.assign(new Error('x'), { status: 429 }))).toBe('limit');
    expect(errorKind('openai', new Error('Connection error.'))).toBe('network');
    expect(errorKind('openai', new Error('странное'))).toBe('other');
  });
});

describe('общий вид галактики', () => {
  const graph: Graph = {
    center: { id: 'c', title: 'C' }, edges: [],
    categories: Array.from({ length: 22 }, (_, i) => ({ id: `k${i}`, title: `K${i}`, color: '#ffffff', count: 14 })),
    nodes: Array.from({ length: 308 }, (_, i) => ({ id: `n${i}`, title: `N${i}`, category: `k${i % 22}`, kind: 'skill' })),
  };

  it.each([[1440, 836, 900], [636, 836, 900], [488, 536, 600]])('помещается в %i×%i при любом повороте', (w, h, screen) => {
    const { clusters } = layoutGraph(graph), focal = screen / 2 / Math.tan(Math.PI / 8);
    const { distance, elevation, shift } = fitHome(clusters, { w, h, focal });
    for (let turn = 0; turn < 60; turn++) {
      for (const { center: [x, y, z], radius } of clusters) {
        const a = Math.atan2(z, x) + (turn / 60) * Math.PI * 2, flat = Math.hypot(x, z), px = Math.cos(a) * flat, pz = Math.sin(a) * flat;
        const k = focal / (distance - pz * Math.cos(elevation) - y * Math.sin(elevation));
        const sy = shift - (y * Math.cos(elevation) - pz * Math.sin(elevation)) * k;
        expect(Math.abs(px * k) + radius * k).toBeLessThanOrEqual(w / 2 + 1);
        expect(Math.abs(sy) + radius * k).toBeLessThanOrEqual(h / 2 + 1);
      }
    }
  });
});
