import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { errorKind, NO_KEY } from '../src/chat/errors';
import { ChatHistory } from '../src/chat/history';
import { ChatService } from '../src/chat/session';
import type { Provider } from '../src/chat/types';
import { fitHome } from '../src/renderer/galaxy/fit';
import { layoutGraph } from '../src/renderer/galaxy/layout';
import type { ChatEvent, Graph } from '../src/shared/types';
import type { Toolbox } from '../src/tools/toolbox';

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

describe('ход вызова инструментов', () => {
  const run = async (provider: Provider, texts: string[]) => {
    const history = new ChatHistory(mkdtempSync(join(tmpdir(), 'ui-')));
    const events: ChatEvent[] = [];
    const toolbox = () => ({ specs: () => [], call: async (name: string) => ({ text: '', readIds: ['a'], isError: name === 'bad' }) }) as unknown as Toolbox;
    const chats = new ChatService(history, () => provider, toolbox, (e) => events.push(structuredClone(e)));
    const { id } = history.create();
    for (const text of texts) await chats.send({ chatId: id, text, provider: 'ollama', model: 'm' });
    return { events, chat: history.get(id)! };
  };

  it('шлёт начало и итог каждого вызова и хранит их с ответом', async () => {
    const { events, chat } = await run({
      listModels: async () => [],
      run: async (o) => { await o.callTool('search_knowledge', { query: 'отступы' }); await o.callTool('bad', {}); o.onText('готово'); },
    }, ['вопрос']);
    const steps = events.flatMap((e) => (e.type === 'tool' ? [[e.index, e.step.state, e.step.detail]] : []));
    expect(steps).toEqual([[0, 'run', 'отступы'], [0, 'ok', 'отступы'], [1, 'run', ''], [1, 'fail', '']]);
    expect(chat.messages[1].steps?.map((s) => s.state)).toEqual(['ok', 'fail']);
  });

  it('удалённый во время ответа чат не возвращается', async () => {
    const history = new ChatHistory(mkdtempSync(join(tmpdir(), 'ui-')));
    const hang: Provider = { listModels: async () => [], run: (o) => new Promise((_r, no) => { o.onText('а'); o.signal.addEventListener('abort', () => no(new Error('x'))); }) };
    const chats = new ChatService(history, () => hang, () => ({ specs: () => [] }) as unknown as Toolbox, () => {});
    const { id } = history.create();
    const sending = chats.send({ chatId: id, text: 'в', provider: 'ollama', model: 'm' });
    chats.discard(id);
    history.remove(id);
    await sending;
    expect(history.list()).toEqual([]);
  });

  it('повтор после ошибки не дублирует вопрос', async () => {
    const { chat } = await run({ listModels: async () => [], run: async () => { throw new Error('нет'); } }, ['вопрос', 'вопрос']);
    expect(chat.messages).toHaveLength(1);
  });
});

describe('общий вид галактики', () => {
  const graph: Graph = {
    center: { id: 'c', title: 'C' }, edges: [],
    categories: Array.from({ length: 22 }, (_, i) => ({ id: `k${i}`, title: `K${i}`, color: '#ffffff', count: 14 })),
    nodes: Array.from({ length: 308 }, (_, i) => ({ id: `n${i}`, title: `N${i}`, category: `k${i % 22}`, kind: 'do' })),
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
