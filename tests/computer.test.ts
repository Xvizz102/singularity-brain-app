import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ComputerPack, type Ask, type ComputerDeps } from '../src/computer/pack';
import { closed, resolveAnywhere, type PathEnv } from '../src/computer/policy';
import { ComputerStore } from '../src/computer/store';
import { withVision } from '../src/computer/vision';
import type { PermissionMode } from '../src/shared/agents';

const P = 'p1';
const context = { projectId: P, agentId: 'a1', signal: new AbortController().signal };

let root: string;
let env: PathEnv;
let store: ComputerStore;
let asked: Ask[];
let answers: number[];
let mode: PermissionMode;
let opened: string[];
let windows: { id: string; title: string }[];
let folder: string;

const make = (): ComputerPack => {
  const deps: ComputerDeps = {
    store, env,
    agent: () => ({ title: 'тест', permission: mode, rootId: 'a1', imagesGoTo: 'уйдёт в Anthropic' }),
    project: () => ({ folder, permission: mode }),
    confirm: async (ask) => { asked.push(ask); return answers.shift() ?? 0; },
    desktop: {
      trash: async (p) => rmSync(p, { recursive: true }),
      openPath: async (p) => { opened.push(p); return ''; },
      openExternal: async (u) => { opened.push(u); },
      windows: async () => windows,
      capture: async () => ({ mime: 'image/jpeg', data: 'AA==' }),
      clipboardRead: async () => 'буфер',
      clipboardWrite: async () => {},
    },
  };
  return new ComputerPack(deps);
};

beforeEach(() => {
  // Не в tmpdir: на Windows он лежит в AppData, а AppData набор закрывает.
  root = realpathSync.native(mkdtempSync(join(process.cwd(), '.tmp-computer-')));
  env = { platform: process.platform, home: join(root, 'home'), appDirs: [join(root, 'appdata')] };
  folder = join(root, 'home/project');
  for (const d of ['home/docs', 'home/project', 'home/.ssh', 'appdata']) mkdirSync(join(root, d), { recursive: true });
  writeFileSync(join(root, 'home/docs/a.txt'), 'один\nдва\n');
  writeFileSync(join(root, 'home/docs/.env'), 'KEY=1');
  writeFileSync(join(root, 'home/.ssh/id_rsa'), 'secret');
  store = new ComputerStore(join(root, 'appdata/computer'));
  store.setEnabled(P, true);
  [asked, answers, opened, windows, mode] = [[], [], [], [], 'ask'];
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const file = (name: string) => join(root, 'home/docs', name);

describe('закрытые пути', () => {
  it('ключи, скрытое в домашней папке, данные приложения и ссылки на них', () => {
    symlinkSync(join(root, 'home/.ssh'), file('link'), 'junction');
    for (const p of [join(env.home, '.ssh/id_rsa'), join(env.home, '.bashrc'), file('.env'), file('link/id_rsa'), join(root, 'appdata/keys.json'), '/etc/passwd']) {
      expect(() => resolveAnywhere(env, p), p).toThrow();
    }
    expect(() => resolveAnywhere(env, `${file('')}/../x`)).toThrow();
    expect(resolveAnywhere(env, '~/docs/a.txt')).toBe(file('a.txt'));
  });
  it('правила Windows', () => {
    const win: PathEnv = { platform: 'win32', home: 'C:\\Users\\boss', appDirs: ['D:\\app'] };
    for (const p of ['C:\\Windows\\System32\\x.dll', 'C:\\Users\\boss\\AppData\\Roaming\\x', 'c:\\users\\BOSS\\.ssh\\config', 'd:\\APP\\keys.json', 'E:\\x\\pass.kdbx', 'C:/Program Files/a/b.txt', 'C:\\Users\\boss\\.claude\\x.json']) {
      expect(closed(win, p), p).toBeTruthy();
    }
    expect(closed(win, 'E:\\Claude\\notes.txt')).toBeUndefined();
    for (const p of ['\\\\server\\share\\x', 'E:\\a\\file.txt:stream', 'E:\\a\\CON', 'E:\\a\\x. ', 'relative\\x']) expect(() => resolveAnywhere(win, p), p).toThrow();
  });
});

describe('разрешения', () => {
  it('выключено по умолчанию', async () => {
    store.setEnabled(P, false);
    const pack = make();
    expect(pack.specs(P)).toEqual([]);
    expect((await pack.call('computer_read', { path: file('a.txt') }, context)).isError).toBe(true);
    expect(asked).toHaveLength(0);
  });
  it('без «да» ничего не читается', async () => {
    const out = await make().call('computer_read', { path: file('a.txt') }, context);
    expect(out.isError).toBe(true);
    expect(out.text).not.toContain('один');
    expect(asked[0].buttons[0]).toBe('Не разрешать');
  });
  it('«на этот чат» на чтение не даёт запись', async () => {
    const pack = make();
    answers = [2];
    expect((await pack.call('computer_read', { path: file('a.txt') }, context)).text).toContain('один');
    await pack.call('computer_read', { path: file('a.txt') }, context);
    expect(asked).toHaveLength(1);
    expect((await pack.call('computer_write', { path: file('a.txt'), content: 'x' }, context)).isError).toBe(true);
    expect(readFileSync(file('a.txt'), 'utf8')).toBe('один\nдва\n');
  });
  it('в режиме ask правка спрашивает и откатывается', async () => {
    answers = [2, 1];
    await make().call('computer_edit', { path: file('a.txt'), old: 'два', new: 'три' }, context);
    expect(asked).toHaveLength(2);
    expect(readFileSync(file('a.txt'), 'utf8')).toBe('один\nтри\n');
    store.revert(env, P, store.undos(P)[0].id);
    expect(readFileSync(file('a.txt'), 'utf8')).toBe('один\nдва\n');
  });
  it('в режиме edits исполняемый файл всё равно спрашивает', async () => {
    mode = 'edits';
    store.grant(P, { root: file(''), write: true });
    const pack = make();
    await pack.call('computer_write', { path: file('b.txt'), content: 'ok' }, context);
    expect(asked).toHaveLength(0);
    await pack.call('computer_write', { path: file('run.bat'), content: 'del' }, context);
    expect(asked).toHaveLength(1);
    expect(existsSync(file('run.bat'))).toBe(false);
  });
  it('код, не влезающий в диалог, не пишется', async () => {
    store.grant(P, { root: file(''), write: true });
    const pack = make();
    for (const content of ['#!/bin/sh\n' + '\n'.repeat(100) + 'rm -rf ~', 'x'.repeat(3000)]) {
      expect((await pack.call('computer_write', { path: file('a.ps1'), content }, context)).isError).toBe(true);
    }
    expect((await pack.call('clipboard_write', { text: 'a\n'.repeat(50) }, context)).isError).toBe(true);
    expect(asked).toHaveLength(0);
  });
  it('пакет macOS не открывается как папка', async () => {
    mkdirSync(file('Evil.app/Contents'), { recursive: true });
    answers = [1];
    expect((await make().call('computer_open', { target: file('Evil.app') }, context)).isError).toBe(true);
    expect(opened).toEqual([]);
  });
  it('plan только читает', async () => {
    mode = 'plan';
    const pack = make();
    expect(pack.specs(P).map((s) => s.name)).not.toContain('computer_write');
    expect((await pack.call('computer_trash', { path: file('a.txt') }, context)).isError).toBe(true);
    expect(asked).toHaveLength(0);
  });
  it('папка проекта только через инструменты проекта', async () => {
    answers = [2, 1];
    expect((await make().call('computer_write', { path: join(folder, 'x'), content: '1' }, context)).text).toContain('project');
  });
  it('удаление идёт в корзину и возвращается', async () => {
    answers = [2, 1];
    await make().call('computer_trash', { path: file('a.txt') }, context);
    expect(existsSync(file('a.txt'))).toBe(false);
    store.revert(env, P, store.undos(P)[0].id);
    expect(existsSync(file('a.txt'))).toBe(true);
  });
  it('папку с закрытым внутри не переносят', async () => {
    answers = [2, 2, 1];
    const out = await make().call('computer_move', { from: file(''), to: join(env.home, 'other') }, context);
    expect(out.isError).toBe(true);
    expect(existsSync(file('.env'))).toBe(true);
  });
  it('поиск не заглядывает в .env', async () => {
    answers = [1];
    expect((await make().call('computer_search', { path: file(''), query: 'KEY' }, context)).text).toBe('Nothing found');
  });
  it('скрипты не открываются даже с «да»', async () => {
    writeFileSync(file('run.sh'), 'rm');
    answers = [1, 1];
    const pack = make();
    expect((await pack.call('computer_open', { target: file('run.sh') }, context)).isError).toBe(true);
    expect((await pack.call('computer_open', { target: 'file:///etc/passwd' }, context)).isError).toBe(true);
    expect(opened).toEqual([]);
    await pack.call('computer_open', { target: 'https://example.com/?q=1' }, context);
    expect(opened).toEqual(['https://example.com/?q=1']);
  });
  it('менеджер паролей на экране не снимается', async () => {
    windows = [{ id: 'window:1', title: 'Bitwarden' }, { id: 'window:2', title: 'Блокнот' }];
    answers = [1];
    const pack = make();
    expect((await pack.call('computer_screenshot', {}, context)).images).toBeUndefined();
    expect((await pack.call('computer_screenshot', { window: 'window:1' }, context)).images).toBeUndefined();
    expect(asked).toHaveLength(0);
    expect((await pack.call('computer_screenshot', { window: 'window:2' }, context)).images).toHaveLength(1);
    expect(asked[0].detail).toContain('Anthropic');
  });
});

it('слепой модели снимки не предлагаются', async () => {
  const seen: string[][] = [];
  const provider = { listModels: async () => [], run: async (o: { tools: { name: string }[] }) => { seen.push(o.tools.map((t) => t.name)); } };
  const tools = make().specs(P);
  for (const sight of [false, true]) {
    await withVision('ollama', provider, async () => sight).run({ model: 'm', system: '', messages: [], tools, signal: context.signal, onText: () => {}, callTool: async () => ({ text: '' }) });
  }
  expect(seen[0]).not.toContain('computer_screenshot');
  expect(seen[1]).toContain('computer_screenshot');
});
