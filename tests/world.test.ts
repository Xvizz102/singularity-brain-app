import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { diffLines } from '../src/renderer/diff';
import { World } from '../src/renderer/world';
import { harness, idle, type Script } from './agents-helpers';

/** Страница на событиях настоящего исполнителя: так ловится расхождение в их порядке. */
function setup(script: Script, options: Parameters<typeof harness>[1] = {}) {
  const world = new World();
  const turns: string[] = [], views: { state?: string; live?: string; request?: string }[] = [];
  world.on((c) => { if (c.type === 'turn') turns.push(c.agentId); });
  const h = harness(script, { ...options, emit: (e) => {
    world.apply(structuredClone(e));
    const id = 'agentId' in e ? e.agentId : e.type === 'agent' ? e.agent.id : undefined;
    if (id) views.push({ state: world.agents.get(id)?.state, live: world.live.get(id)?.text, request: world.request(id) });
  } });
  const project = h.runtime.createProject('П'), thread = h.runtime.newThread(project.id, 'тред');
  world.load(h.runtime.listProjects(), h.runtime.listAgents());
  return { ...h, world, turns, views, project, thread };
}

describe('состояние страницы', () => {
  it('сообщение из очереди начинает новый ответ, а не дописывает прежний', async () => {
    let n = 0;
    const h = setup(async (o) => { o.onText(`ответ ${++n}`); await new Promise((r) => setTimeout(r, 20)); });
    void h.runtime.send(h.thread.id, 'раз');
    await new Promise((r) => setTimeout(r, 5));
    void h.runtime.send(h.thread.id, 'два');
    await idle(h.runtime);
    expect(h.views.map((v) => v.live)).toContain('ответ 2');
    expect(h.views.every((v) => !v.live?.includes('ответ 1ответ'))).toBe(true);
    expect(h.world.live.size).toBe(0);
  });

  it('вопрос человеку заканчивает ход', async () => {
    const h = setup(async (o) => { await o.callTool('ask_user', { question: 'Какой цвет?' }); });
    await h.runtime.send(h.thread.id, 'сделай');
    expect(h.world.waiting().map((a) => a.id)).toEqual([h.thread.id]);
    expect(h.world.live.has(h.thread.id)).toBe(false);
    expect(h.turns.at(-1)).toBe(h.thread.id);
  });

  it('разрешение не обрывает живой ответ и уходит из списка', async () => {
    const h = setup(async (o) => { o.onText('пробую'); await o.callTool('run_command', { command: 'npm test' }); });
    h.runtime.updateProject(h.project.id, { folder: mkdtempSync(join(tmpdir(), 'w-')) });
    await h.runtime.send(h.thread.id, 'проверь');
    const waiting = h.views.filter((v) => v.state === 'needs_you');
    expect(waiting.length).toBeGreaterThan(0);
    expect(waiting.every((v) => v.live === 'пробую' && v.request && !v.request.startsWith('Агент «'))).toBe(true);
    expect(h.world.approvals.size).toBe(0);
  });

  it('помнит, что человек ещё не видел, и показывает сначала важное', async () => {
    const h = setup((o) => { o.onText('готово'); });
    const other = h.runtime.newThread(h.project.id, 'второй');
    await h.runtime.send(h.thread.id, 'сделай');
    const done = h.world.agents.get(h.thread.id)!;
    expect(h.world.fresh(done)).toBe(true);
    h.world.see(h.thread.id);
    expect(h.world.fresh(done)).toBe(false);
    h.world.apply({ type: 'agent', agent: { ...h.world.agents.get(other.id)!, state: 'needs_you', updatedAt: 1 } });
    expect(h.world.threads(h.project.id).map((a) => a.id)).toEqual([other.id, h.thread.id]);
  });

  it('удаление убирает агента вместе с детьми', () => {
    const h = setup(() => {}), child = { ...h.thread, id: 'k', parentId: h.thread.id, role: 'subagent' as const };
    h.world.apply({ type: 'agent', agent: child });
    h.world.removeAgent(h.thread.id);
    expect(h.world.agents.has('k')).toBe(false);
  });
});

describe('разница текстов', () => {
  it('считает строки и отмечает изменённые слова', () => {
    const d = diffLines('a\ngap: 13px;\nb\n', 'a\ngap: 16px;\nb\nc\n');
    expect([d.added, d.removed]).toEqual([2, 1]);
    const del = d.hunks[0].find((l) => l.kind === 'del')!;
    expect(del.parts?.filter((p) => p.hit).map((p) => p.text).join('')).toContain('13');
  });
  it('новый файл весь добавлен, одинаковые тексты без кусков', () => {
    expect(diffLines('', 'a\nb\n').added).toBe(2);
    expect(diffLines('a\n', 'a\n').hunks).toEqual([]);
  });
});
