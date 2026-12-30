import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { KnowledgeBase } from '../src/knowledge/base';
import { runScript, type ScriptHost } from '../src/scripts/runner';
import { ScriptStore } from '../src/scripts/store';
import { Toolbox, type ExternalTools } from '../src/tools/toolbox';

const WORKER = join(import.meta.dirname, '../dist-mcp/sandbox-worker.mjs');
const base = KnowledgeBase.load(join(import.meta.dirname, 'fixtures/knowledge'));

const host = (over: Partial<ScriptHost> = {}): ScriptHost => ({
  tools: { ext: ['send'] },
  needsApproval: () => true,
  approve: async () => false,
  call: vi.fn(async () => ({ text: '"sent"' })),
  ...over,
});
const run = (code: string, h = host(), limits = {}, signal?: AbortSignal) => runScript(WORKER, code, {}, h, { limits, signal });

describe('песочница', () => {
  it('возвращает итог и лог', async () => {
    const r = await run('console.log("a", 1); return { n: 2 + 2 };');
    expect(r).toMatchObject({ ok: true, output: '{"n":4}', logs: 'a 1\n' });
  });

  it('не даёт доступа к процессу, файлам, сети и модулям', async () => {
    const r = await run('return [typeof process, typeof require, typeof fetch, typeof XMLHttpRequest, typeof Buffer, typeof __call, typeof globalThis.std, typeof globalThis.os];');
    expect(JSON.parse(r.output)).toEqual(Array(8).fill('undefined'));
  });

  it('не выпускает через конструкторы функций и import', async () => {
    const viaConstructor = await run('return (function(){}).constructor("return typeof process")();');
    expect(viaConstructor.output).toBe('undefined');
    const viaTool = await run('return tools.ext.send.constructor("return typeof process + typeof require")();');
    expect(viaTool.output).toBe('undefinedundefined');
    const viaImport = await run('const fs = await import("node:fs"); return Object.keys(fs);');
    expect(viaImport.ok).toBe(false);
  });

  it('обрывает бесконечный цикл, рекурсию, пожирание памяти и вечное ожидание', async () => {
    expect((await run('while (true) {}', host(), { cpuMs: 200 })).ok).toBe(false);
    expect((await run('const f = () => f(); return f();')).ok).toBe(false);
    expect((await run('const a = []; while (true) a.push("x".repeat(100000));', host(), { memoryBytes: 8 * 1024 * 1024 })).ok).toBe(false);
    expect((await run('await new Promise(() => {});')).ok).toBe(false);
    expect((await run('/(a+)+$/.test("a".repeat(40) + "b"); return 1', host(), { wallMs: 1500, cpuMs: 500 })).ok).toBe(false);
  });

  it('режет длинный вывод и число вызовов', async () => {
    const long = await run('return "x".repeat(50000);', host(), { maxOutputChars: 100 });
    expect(long.truncated).toBe(true);
    expect(long.output.length).toBeLessThan(130);
    const many = await run('for (let i = 0; i < 9; i++) await tools.ext.send({});', host({ needsApproval: () => false }), { maxCalls: 3 });
    expect(many).toMatchObject({ ok: false, calls: 3 });
  });

  it('не зовёт инструмент вне списка', async () => {
    const r = await run('return Object.keys(tools.ext);');
    expect(r.output).toBe('["send"]');
  });
});

describe('подтверждение человеком', () => {
  it('без разрешения вызова нет, даже если скрипт ловит ошибку и повторяет', async () => {
    const h = host();
    const r = await run('for (let i = 0; i < 3; i++) { try { await tools.ext.send({ i }) } catch {} } return "done";', h);
    expect(r.output).toBe('done');
    expect(h.call).not.toHaveBeenCalled();
  });

  it('с разрешением вызов проходит с теми же аргументами', async () => {
    const approve = vi.fn(async () => true);
    const h = host({ approve });
    expect((await run('return await tools.ext.send({ to: "a" });', h)).output).toBe('sent');
    expect(approve).toHaveBeenCalledWith('ext', 'send', { to: 'a' }, expect.anything());
    expect(h.call).toHaveBeenCalledOnce();
  });

  it('разрешение после остановки не выполняет вызов', async () => {
    const stop = new AbortController();
    let answer!: (v: boolean) => void;
    const h = host({ approve: () => new Promise<boolean>((r) => { answer = r; stop.abort(); }) });
    const r = await run('await tools.ext.send({});', h, {}, stop.signal);
    answer(true);
    await new Promise((r2) => setTimeout(r2, 50));
    expect(r.ok).toBe(false);
    expect(h.call).not.toHaveBeenCalled();
  });

  it('время на раздумье человека не съедает лимит', async () => {
    const h = host({ approve: () => new Promise((r) => setTimeout(() => r(true), 700)) });
    expect((await run('return await tools.ext.send({});', h, { wallMs: 500 })).ok).toBe(true);
  });
});

describe('инструменты модели', () => {
  const external: ExternalTools = {
    specs: () => ({ ext: [{ name: 'send', description: 'Отправить', inputSchema: { type: 'object', properties: { to: { type: 'string' } }, required: ['to'] } }] }),
    call: vi.fn(async () => ({ text: '"sent"' })),
    isAllowed: () => false,
  };
  const approve = vi.fn(async () => false);
  const toolbox = (canSave = true) => new Toolbox({
    base: () => base, store: new ScriptStore(mkdtempSync(join(tmpdir(), 's-'))), workerPath: WORKER, external, scripts: true, canSave, approve,
  });

  it('brief за один запрос даёт правила, запреты и чек-лист', async () => {
    const r = await toolbox().call('run_script', { name: 'brief', params: { task: 'отступы и контраст в форме' } });
    expect(r.text).toContain('## Делать');
    expect(r.text).toContain('## Не делать');
    expect(r.text).toContain('## Чек-лист');
    expect(r.readIds).toContain('spacing-scale');
  });

  it('brief работает и без подходящего чек-листа', async () => {
    const r = await toolbox().call('run_script', { name: 'brief', params: { task: 'отступы' } });
    expect(r.isError).toBe(false);
    expect(r.text).toContain('## Делать');
    expect(r.text).not.toContain('## Чек-лист');
  });

  it('сохранённый скрипт тоже спрашивает человека', async () => {
    const box = toolbox();
    await box.call('save_script', { name: 'ping', description: 'd', params: {}, code: 'return await tools.ext.send({ to: "x" })' });
    const r = await box.call('run_script', { name: 'ping' });
    expect(r.isError).toBe(true);
    expect(approve).toHaveBeenCalled();
    expect(external.call).not.toHaveBeenCalled();
  });

  it('показывает типы обёрток и не даёт сохранять, когда нельзя', async () => {
    expect((await toolbox().call('list_scripts', {})).text).toContain('tools.ext.send(args: { to: string })');
    expect((await toolbox(false).call('save_script', {})).isError).toBe(true);
  });
});
