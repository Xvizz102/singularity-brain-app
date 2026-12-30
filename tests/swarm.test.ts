import { existsSync, readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { SwarmSettings } from '../src/shared/agents';
import { harness, idle, lastText, temp, type Script } from './agents-helpers';

const on: SwarmSettings = { on: true, size: 4, layout: 'hierarchy' };
const task = (role: string, files: string[]) => ({ role, goal: `make ${role}`, files, done_when: 'written' });
const TWO = [task('one', ['one.txt']), task('two', ['two.txt'])];

/** Ведущий запускает рой, исполнители и проверяющий отвечают по шаблону задачи. */
function swarm(tasks: ReturnType<typeof task>[], worker?: (role: string, o: Parameters<Script>[0]) => Promise<void>) {
  const log = { started: '', reviewers: 0, lead: [] as string[], tools: {} as Record<string, string[]>, system: '' };
  const script: Script = async (o) => {
    const text = lastText(o);
    const role = /Role: (\w+)/.exec(text)?.[1];
    if (role === 'reviewer') {
      log.reviewers++;
      log.tools.reviewer = o.tools.map((t) => t.name);
      return o.onText('OK');
    }
    if (role) {
      log.tools[role] = o.tools.map((t) => t.name);
      if (worker) await worker(role, o);
      else await o.callTool('write_file', { path: `${role}.txt`, content: role });
      return o.onText(`${role} done`);
    }
    log.lead.push(text);
    log.system = o.system;
    if (text === 'go') log.started = (await o.callTool('swarm_start', { tasks })).text;
    o.onText('ok');
  };
  return { log, script };
}

async function run(script: Script, settings: SwarmSettings = on, answer: 'once' | 'deny' = 'once') {
  const folder = temp('s-');
  const h = harness(script, { answer });
  const project = h.runtime.createProject('П');
  h.runtime.updateProject(project.id, { folder, permission: 'edits' });
  const lead = h.runtime.listAgents(project.id)[0];
  await h.runtime.send(lead.id, 'go', settings);
  await idle(h.runtime);
  return { ...h, folder, project, lead };
}

describe('рой', () => {
  it('вся папка не раздаётся, даже когда путь к ней идёт через ссылку', async () => {
    const real = temp('s-'), link = join(temp('l-'), 'proj');
    symlinkSync(real, link, 'junction');
    const { log, script } = swarm([task('one', ['.']), task('two', ['b'])]);
    const h = harness(script, { answer: 'once' });
    const project = h.runtime.createProject('П');
    h.runtime.updateProject(project.id, { folder: link, permission: 'edits' });
    await h.runtime.send(h.runtime.listAgents(project.id)[0].id, 'go', on);
    expect(log.started).toContain('whole project');
  });

  it('спрашивает человека, запускает исполнителей и одного проверяющего, будит ведущего один раз', async () => {
    const { log, script } = swarm(TWO);
    const h = await run(script);
    expect(h.asked.map((a) => a.tool)).toEqual(['swarm_start']);
    expect(h.asked[0].summary).toContain('исполнителей: 2');
    expect(h.asked[0].detail).toContain('2 000 000'.replace(/ /g, '\u00a0'));
    expect(readFileSync(join(h.folder, 'one.txt'), 'utf8')).toBe('one');
    expect(log.reviewers).toBe(1);
    expect(log.lead).toHaveLength(2);
    expect(log.lead[1]).toContain('Swarm finished');
    expect(log.lead[1]).toContain('two done');
    expect(h.runtime.listSwarms(h.project.id)).toMatchObject([{ state: 'done', members: [{ role: 'one' }, { role: 'two' }] }]);
    expect(h.events.filter((e) => e.type === 'signal').length).toBeGreaterThanOrEqual(3);
    // Участники не плодят агентов и не запускают команды, проверяющий не пишет.
    for (const name of ['spawn_agent', 'swarm_start', 'run_command', 'update_memory']) expect(log.tools.one).not.toContain(name);
    for (const name of ['write_file', 'edit_file', 'board_post']) expect(log.tools.reviewer).not.toContain(name);
  });

  it('отказ человека: никто не запускается', async () => {
    const { log, script } = swarm(TWO);
    const h = await run(script, on, 'deny');
    expect(log.started).toContain('declined');
    expect(h.runtime.listAgents(h.project.id)).toHaveLength(1);
  });

  it('без режима роя инструмента нет', async () => {
    const { log, script } = swarm(TWO);
    const h = await run(script, { ...on, on: false });
    expect(log.started).toContain('not available');
    expect(log.system).not.toContain('Swarm mode');
    expect(h.asked).toEqual([]);
  });

  it('чужой файл закрыт на уровне инструмента', async () => {
    const results: Record<string, string> = {};
    const { script } = swarm([task('one', ['one.txt']), task('two', ['dir/'])], async (role, o) => {
      if (role === 'one') {
        results.foreign = (await o.callTool('write_file', { path: 'dir/x.txt', content: 'x' })).text;
        results.case = (await o.callTool('write_file', { path: 'DIR/x.txt', content: 'x' })).text;
        results.none = (await o.callTool('write_file', { path: 'other.txt', content: 'x' })).text;
      } else results.own = (await o.callTool('write_file', { path: 'dir/x.txt', content: 'x' })).text;
    });
    const h = await run(script);
    expect(results.foreign).toContain('belongs to "two"');
    expect(results.case).toContain('belongs to "two"');
    expect(results.none).toContain('Not your file');
    expect(results.own).toContain('Written');
    expect(existsSync(join(h.folder, 'other.txt'))).toBe(false);
  });

  it('пересекающиеся файлы, в том числе через ссылку и вся папка целиком, не принимаются', async () => {
    for (const tasks of [[task('one', ['src/']), task('two', ['src/a.ts'])], [task('one', ['A.txt']), task('two', ['a.txt'])], [task('one', ['.']), task('two', ['b'])]]) {
      const { log, script } = swarm(tasks);
      await run(script);
      expect(log.started).toMatch(/same files|whole project/);
    }
    const { log, script } = swarm([task('one', ['real.txt']), task('two', ['link.txt'])]);
    const folder = temp('s-');
    symlinkSync(join(folder, 'real.txt'), join(folder, 'link.txt'));
    const h = harness(script, { answer: 'once' });
    const project = h.runtime.createProject('П');
    h.runtime.updateProject(project.id, { folder, permission: 'edits' });
    await h.runtime.send(h.runtime.listAgents(project.id)[0].id, 'go', on);
    expect(log.started).not.toContain('Swarm started');
  });

  it('не больше выбранного числа исполнителей', async () => {
    const { log, script } = swarm([task('a', []), task('b', []), task('c', [])]);
    await run(script, { ...on, size: 2 });
    expect(log.started).toBe('At most 2 workers');
  });

  it('в mesh исполнители пишут друг другу, в hierarchy только ведущему', async () => {
    for (const layout of ['hierarchy', 'mesh'] as const) {
      const seen: number[] = [];
      const { script } = swarm(TWO, async (_role, o) => { seen.push(JSON.parse((await o.callTool('list_agents', {})).text).length); });
      await run(script, { ...on, layout });
      expect(seen).toEqual(layout === 'mesh' ? [2, 2] : [1, 1]);
    }
  });

  it('доска читается по ключу', async () => {
    const got: string[] = [];
    const { script } = swarm(TWO, async (role, o) => {
      if (role === 'one') {
        await o.callTool('board_post', { key: 'api', text: 'port 80' });
        expect((await o.callTool('board_post', { key: 'big', text: 'x'.repeat(501) })).isError).toBe(true);
      } else got.push((await o.callTool('board_read', {})).text, (await o.callTool('board_read', { key: 'api' })).text);
    });
    await run(script);
    expect(got).toEqual(['api', 'one: port 80']);
  });

  it('предел токенов роя останавливает участников', async () => {
    const { log, script } = swarm(TWO, async (_role, o) => {
      o.onUsage!({ input: 900, output: 200 });
      await o.callTool('list_agents', {});
    });
    const h = await run(script, { ...on, tokenLimit: 1000 });
    expect(log.reviewers).toBe(0);
    expect(h.runtime.listSwarms(h.project.id)[0].state).toBe('failed');
    expect(log.lead.at(-1)).toContain('token limit');
  });

  it('остановка роя останавливает всех и освобождает файлы', async () => {
    const { script } = swarm(TWO, async (_role, o) => new Promise((_r, no) => o.signal.addEventListener('abort', () => no(new Error('x')))));
    const folder = temp('s-');
    const h = harness(script, { answer: 'once' });
    const project = h.runtime.createProject('П');
    h.runtime.updateProject(project.id, { folder, permission: 'edits' });
    await h.runtime.send(h.runtime.listAgents(project.id)[0].id, 'go', on);
    h.runtime.stopSwarm(h.runtime.listSwarms(project.id)[0].id);
    await idle(h.runtime);
    expect(h.runtime.listSwarms(project.id)[0].state).toBe('stopped');
    expect(h.runtime.listAgents(project.id).map((a) => a.state)).toEqual(['done', 'stopped', 'stopped']);
  });
});
