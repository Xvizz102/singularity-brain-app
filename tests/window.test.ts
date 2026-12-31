import { describe, expect, it } from 'vitest';
import type { AgentInfo, Swarm } from '../src/shared/agents';
import { plainError } from '../src/renderer/errors';
import { diffLines } from '../src/renderer/diff';
import { World } from '../src/renderer/world';

describe('ошибки для человека', () => {
  it('код даёт русский текст, исходный остаётся в подробностях', () => {
    expect(plainError(new Error("Error invoking remote method 'install:run': Error: [plan-expired] Plan expired, make a new one")))
      .toEqual({ text: 'План устарел. Составьте его заново.', detail: 'Plan expired, make a new one' });
  });
  it('неизвестный английский текст не выдаётся за объяснение', () => {
    expect(plainError(new Error('[weird-code] Something odd'))).toEqual({ text: 'Не получилось.', detail: 'Something odd' });
    expect(plainError('boom')).toEqual({ text: 'Не получилось.', detail: 'boom' });
  });
  it('русский текст показывается как есть, проверка полей без JSON', () => {
    expect(plainError(new Error('Нет такой версии'))).toEqual({ text: 'Нет такой версии' });
    expect(plainError(new Error("Error invoking remote method 'x': ZodError: [\n  {\n    \"message\": \"Слишком длинно\"\n  }\n]"))).toEqual({ text: 'Слишком длинно' });
  });
});

describe('разница по словам', () => {
  it('русское слово отмечается целиком, а не по буквам', () => {
    const { hunks } = diffLines('Высоту карточки задавать нельзя\n', 'Ширину карточки задавать нельзя\n');
    expect(hunks[0].find((l) => l.kind === 'add')?.parts?.filter((p) => p.hit).map((p) => p.text)).toEqual(['Ширину']);
  });
});

const agent = (id: string, more: Partial<AgentInfo> = {}): AgentInfo => ({ id, projectId: 'p', role: 'thread', title: id, state: 'working', model: { provider: 'claude-code', model: 'opus' }, permission: 'ask', usage: { input: 0, output: 0 }, createdAt: 1, updatedAt: 1, ...more });
const swarm = (state: Swarm['state'], id = 's'): Swarm => ({ id, projectId: 'p', leadId: 'lead', layout: 'mesh', size: 2, tokenLimit: 1000, usage: { input: 1, output: 1 }, state, members: [{ agentId: 'one', role: 'Первый', task: 't', files: [] }], board: [] });

describe('рой и чтение в окне', () => {
  it('работающий рой важнее закончившего, участник тоже его видит', () => {
    const world = new World();
    world.load([], [agent('lead'), agent('one', { parentId: 'lead', role: 'subagent' })]);
    world.apply({ type: 'swarm', swarm: swarm('running', 'new') });
    world.apply({ type: 'swarm', swarm: swarm('done', 'old') });
    expect(world.swarmOf('lead')?.id).toBe('new');
    expect(world.swarmOf('one')?.id).toBe('new');
  });
  it('запись на доску не повторяется', () => {
    const world = new World();
    world.apply({ type: 'swarm', swarm: swarm('running') });
    const entry = { id: 'b', at: 1, agentId: 'one', key: 'k', text: 't' };
    world.apply({ type: 'board', swarmId: 's', entry });
    world.apply({ type: 'board', swarmId: 's', entry });
    expect(world.swarms.get('s')?.board).toHaveLength(1);
  });
  it('чтение разделов складывается в один скилл', () => {
    const world = new World();
    world.apply({ type: 'read', agentId: 'one', ids: ['shared/focus#steps', 'shared/focus#example'] });
    expect([...world.readers.get('shared/focus')!.get('one')!.sections]).toEqual(['shared/focus#steps', 'shared/focus#example']);
  });
  it('вопрос виден, пока агент ждёт, и исчезает после ответа', () => {
    const world = new World();
    world.load([], [agent('one')]);
    world.apply({ type: 'question', agentId: 'one', question: 'какой цвет?' });
    world.apply({ type: 'agent', agent: agent('one', { state: 'needs_you' }) });
    expect(world.request('one')).toBe('Какой цвет?');
    world.apply({ type: 'agent', agent: agent('one', { state: 'working' }) });
    expect(world.request('one')).toBeUndefined();
  });
});
