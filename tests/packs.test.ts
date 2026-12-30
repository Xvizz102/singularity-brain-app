import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { describePlan, inside, Installer } from '../src/packs/install';
import { offerRollback } from '../src/packs';
import { errorCode } from '../src/packs/errors';
import { PackLibrary } from '../src/packs/library';
import { compare } from '../src/packs/search';
import { createToolPack, type PacksDeps } from '../src/packs/tools';
import { SkillStore } from '../src/skills/store';
import { tar, zip } from './archives';

const temp = () => mkdtempSync(join(tmpdir(), 'packs-'));
const commit = 'a'.repeat(40);

/** GitHub и Godot Asset Library без сети. */
const net = (files: Record<string, string>, asset = zip([])) => (async (input: string) => {
  if (input.includes('info/refs')) return new Response(`001e# service=git-upload-pack\n0000003f${commit} HEAD\0\n0000`);
  if (input.includes('codeload')) return new Response(new Uint8Array(tar(Object.entries(files).map(([name, data]) => ({ name: `r-1/${name}`, data })))));
  if (input.includes('/api/asset/7')) return Response.json({ download_url: 'https://github.com/a/b/x.zip', version_string: '1.0', browse_url: '' });
  return new Response(new Uint8Array(asset));
}) as unknown as typeof fetch;

const REPO = {
  LICENSE: 'Permission is hereby granted, free of charge, to any person obtaining a copy',
  'docs/use.md': 'Intro\nCall init() before anything else.\n',
  'skills/demo/SKILL.md': '---\nname: demo\ndescription: demo skill\n---\nDo it.\n',
  'skills/demo/run.sh': 'echo hi',
};

describe('наборы', () => {
  const setup = async () => {
    const skills = new SkillStore(temp());
    const lib = new PackLibrary(temp(), skills, net(REPO));
    const preview = await lib.preview('a/r');
    return { skills, lib, preview, pack: () => lib.add(preview.staged, true) };
  };

  it('предпросмотр ничего не добавляет, после добавления скиллы включены и помечены чужими', async () => {
    const { skills, lib, preview, pack } = await setup();
    expect(preview).toMatchObject({ commit, license: 'MIT', found: { kinds: ['skills'], scripts: ['skills/demo/run.sh'] } });
    expect(lib.list()).toEqual([]);
    pack();
    expect(skills.list()).toMatchObject([{ name: 'demo', state: 'active', tainted: true, origin: 'import' }]);
  });

  it('утверждение без настоящей цитаты в набор не попадает', async () => {
    const { lib, pack } = await setup();
    const { id } = pack();
    const note = (line: number, quote: string, sources = [{ file: 'docs/use.md', line, quote }]) =>
      lib.addNote(id, { title: 't', kind: 'recipe', claims: [{ text: 'сначала init', sources }] });
    expect(() => note(1, '', [])).toThrow('without a source');
    expect(() => note(2, 'Call shutdown() first')).toThrow('not found');
    expect(() => note(50, 'Call init() before')).toThrow('not found');
    expect(() => note(1, 'x', [{ file: '../pack.json', line: 1, quote: 'commit-commit' }])).toThrow('not found');
    expect(lib.renderNote(id, note(2, 'Call init() before anything else.'))).toContain(`/blob/${commit}/docs/use.md#L2`);
  });
});

describe('свои скиллы', () => {
  const text = { name: 's', description: 'd', body: 'старое' };

  it('черновик ждёт человека, режим «сам» не касается чужого', () => {
    const store = new SkillStore(temp());
    expect(store.create(text, { tainted: false }).state).toBe('draft');
    store.setSettings({ auto: true, askAlways: [] });
    expect(store.create({ ...text, name: 'own' }, { tainted: false }).state).toBe('active');
    expect(store.create({ ...text, name: 'web' }, { tainted: true }).state).toBe('draft');
    expect(store.create({ ...text, name: 'imp' }, { tainted: false, origin: 'import' }).state).toBe('draft');
  });

  it('новая версия включается только если не хуже на примерах, и откатывается', async () => {
    const store = new SkillStore(temp());
    store.setSettings({ auto: true, askAlways: [] });
    const { id } = store.create(text, { tainted: false });
    const change = { ...text, body: 'новое' };
    // Без примеров проверить нечем: ждёт человека.
    expect((await store.propose(id, change, 'r', false)).skill.pending).toBeDefined();
    store.reject(id);
    store.addExample(id, { task: 't', expect: ['x'] });
    const judge = (bad: string) => async (system: string, user: string) =>
      system.startsWith('You are a grader') ? (user.includes(bad) ? 'FAIL' : 'PASS') : system.includes('новое') ? 'new' : 'old';
    const worse = await store.propose(id, change, 'r', false, judge('new'));
    expect(worse).toMatchObject({ comparison: { better: false } });
    expect(worse.skill.version).toBe(1);
    const same = await store.propose(id, change, 'r', false, judge('nothing'));
    expect(same.skill).toMatchObject({ version: 4, state: 'active' });
    expect(store.rollback(id, 1).version).toBe(1);
    expect(store.text(id).body).toBe('старое');
    expect(store.detail(id).bodies).toHaveLength(4);
  });
});

describe('установка', () => {
  const project = () => {
    const dir = temp();
    writeFileSync(join(dir, 'project.godot'), 'x');
    mkdirSync(join(dir, 'addons/p'), { recursive: true });
    writeFileSync(join(dir, 'addons/p/a.gd'), 'мой файл');
    return dir;
  };
  const asset = zip([{ name: 'top/addons/p/a.gd', data: 'new' }, { name: 'top/addons/p/sub/b.gd', data: 'b' }, { name: 'top/demo.gd', data: 'no' }]);

  it('берёт только addons, откат возвращает прежнее и бережёт правки после установки', async () => {
    const dir = project();
    const installer = new Installer({ journal: temp(), fetcher: net({}, asset) });
    const plan = await installer.plan(dir, { stack: 'godot', name: '7' });
    expect(readFileSync(join(dir, 'addons/p/a.gd'), 'utf8')).toBe('мой файл');
    await installer.apply(plan.id, false);
    expect(existsSync(join(dir, 'demo.gd'))).toBe(false);
    writeFileSync(join(dir, 'addons/p/sub/b.gd'), 'правка');
    await expect(installer.rollback(plan.id)).rejects.toThrow('Files changed');
    await installer.rollback(plan.id, true);
    expect(readFileSync(join(dir, 'addons/p/a.gd'), 'utf8')).toBe('мой файл');
    expect(existsSync(join(dir, 'addons/p/sub'))).toBe(false);
  });

  it('сбой пакетного менеджера возвращает файлы', async () => {
    const dir = temp();
    writeFileSync(join(dir, 'package.json'), '{}');
    const registry = (async () => Response.json({ 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': { dist: { tarball: 't', integrity: 'sha512-x' }, scripts: { postinstall: 'node x' } } } })) as unknown as typeof fetch;
    const installer = new Installer({
      journal: temp(), fetcher: registry,
      run: async () => { writeFileSync(join(dir, 'package.json'), 'испорчено'); throw new Error('boom'); },
    });
    const plan = await installer.plan(dir, { stack: 'npm', name: 'pkg' });
    expect(plan.scripts).toEqual(['postinstall: node x']);
    await expect(installer.apply(plan.id, false)).rejects.toThrow('without running');
    const again = await installer.plan(dir, { stack: 'npm', name: 'pkg' });
    await expect(installer.apply(again.id, true)).rejects.toThrow('restored');
    expect(readFileSync(join(dir, 'package.json'), 'utf8')).toBe('{}');
    await expect(installer.plan(dir, { stack: 'npm', name: '-g' })).rejects.toThrow('Invalid npm');
  });

  it('незаконченная установка видна после перезапуска и откатывается', async () => {
    const dir = temp();
    writeFileSync(join(dir, 'package.json'), '{}');
    const journal = temp();
    const registry = (async () => Response.json({ 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': { dist: { tarball: 't', integrity: 'sha512-x' } } } })) as unknown as typeof fetch;
    let started!: () => void;
    const hanging = new Promise<void>((resolve) => { started = resolve; });
    // Приложение «закрыли» посреди npm install: промис не завершится никогда.
    const crashed = new Installer({ journal, fetcher: registry, run: () => { writeFileSync(join(dir, 'package.json'), 'наполовину'); started(); return new Promise(() => {}); } });
    const plan = await crashed.plan(dir, { stack: 'npm', name: 'pkg' });
    void crashed.apply(plan.id, false);
    await hanging;
    expect(crashed.unfinished()).toEqual([]);
    const restarted = new Installer({ journal, run: async () => '' });
    expect(restarted.unfinished()).toMatchObject([{ status: 'pending', plan: { id: plan.id } }]);
    await offerRollback({ installer: restarted, confirm: async () => true, emit: () => {} } as unknown as PacksDeps);
    expect(readFileSync(join(dir, 'package.json'), 'utf8')).toBe('{}');
    expect(restarted.history()).toEqual([]);
  });

  it('копии лежат отдельными файлами, в журнале только хеши', async () => {
    const dir = project();
    const journal = temp();
    const installer = new Installer({ journal, fetcher: net({}, asset) });
    const plan = await installer.plan(dir, { stack: 'godot', name: '7' });
    await installer.apply(plan.id, false);
    const record = JSON.parse(readFileSync(join(journal, plan.id, 'record.json'), 'utf8'));
    expect(readFileSync(join(journal, plan.id, record.before['addons/p/a.gd']), 'utf8')).toBe('мой файл');
    expect(record.after['addons/p/a.gd']).toMatch(/^[0-9a-f]{64}$/);
  });

  it('чужой текст не прячет предупреждение в окне подтверждения', () => {
    const evil = `node x${'\n'.repeat(500)}\u202e всё безопасно ${'a'.repeat(5000)}`;
    const text = describePlan({ id: 'i', stack: 'npm', name: 'p', version: '1', dir: '/d', downloads: [evil], changes: [], commands: [], hash: 'h', scripts: [evil], notes: [evil], repo: evil });
    expect(text.startsWith('ВНИМАНИЕ')).toBe(true);
    expect(text).not.toContain('\u202e');
    expect(text.split('\n').length).toBeLessThan(20);
    expect(text.length).toBeLessThan(1500);
  });

  it('ссылка из проекта наружу не даёт писать за его пределы', () => {
    const dir = temp();
    symlinkSync(temp(), join(dir, 'addons'), 'junction');
    expect(() => inside(dir, 'addons/x.gd')).toThrow('leaves the project');
  });

  it('без согласия агент ничего не ставит', async () => {
    const dir = project();
    const skills = new SkillStore(temp());
    const titles: string[] = [];
    const deps: PacksDeps = {
      skills, packs: new PackLibrary(temp(), skills), installer: new Installer({ journal: temp(), fetcher: net({}, asset) }), sources: [],
      projectDir: () => dir, mayWrite: (_p, agent) => agent !== 'planner', emit: () => {},
      confirm: async (title) => { titles.push(title); return false; },
    };
    const tools = createToolPack(deps);
    const call = (agentId: string) => tools.call('plugin_install', { stack: 'godot', name: '7' }, { projectId: 'p', agentId, signal: new AbortController().signal });
    expect((await call('planner')).isError).toBe(true);
    const planner = { projectId: 'p', agentId: 'planner', signal: new AbortController().signal };
    const created = await tools.call('own_skill_create', { name: 'n', description: 'd', body: 'b', example: { task: 't', expect: ['x'] } }, planner);
    expect(created.isError).toBe(true);
    expect(skills.list()).toEqual([]);
    expect(titles).toEqual([]);
    expect((await call('worker')).text).toContain('"installed":false');
    expect(titles).toHaveLength(1);
    expect(existsSync(join(dir, 'addons/p/sub'))).toBe(false);
  });
});

it('похожее на популярное имя помечается', async () => {
  const known = [{ source: 'pypi' as const, name: 'requests', description: '', downloads: 1e6 }, { source: 'pypi' as const, name: 'request', description: '', downloads: 10, vulnerabilities: [] }];
  const [, fake] = await compare(known, known, (async () => Response.json({})) as unknown as typeof fetch);
  expect(fake.warnings.join()).toContain('подделка');
});

it('всё, что видит модель, на английском', () => {
  const skills = new SkillStore(temp());
  skills.create({ name: 'demo', description: 'd', body: 'b' }, { tainted: true, active: true });
  const pack = createToolPack({ skills, packs: { list: () => [] }, projectDir: () => '/p' } as unknown as PacksDeps);
  expect(JSON.stringify(pack.specs('p')) + pack.promptSection('p')).not.toMatch(/[а-яё]/i);
});

it('коды ошибок для экрана', () => {
  const cases: [string, string][] = [
    ['plan-expired', 'Plan expired, make a new one'],
    ['needs-scripts', 'This package cannot be installed without running its scripts'],
    ['install-failed-restored', 'Install aborted, project restored: registry.npmjs.org returned 404'],
    ['install-failed-broken', 'Install failed (boom) and so did the restore: x. Rollback can be retried.'],
    ['no-godot', 'No project.godot in the folder'], ['no-addons', 'Archive has no addons/ folder'],
    ['not-npm', 'Project uses yarn.lock: only npm is supported'], ['server-exists', 'Server "a" already exists in .mcp.json'],
    ['preview-expired', 'Preview expired, open the repository again'], ['bad-url', 'Expected https://github.com/owner/repo'],
    ['repo-missing', 'github.com returned 404'], ['archive-bad', 'Unsafe path in archive: "../x"'], ['archive-bad', 'Archive looks like a decompression bomb'],
    ['too-big', 'Archive expands to too much data'], ['offline', 'fetch failed'], ['not-found', 'registry.npmjs.org returned 404'],
  ];
  for (const [code, message] of cases) expect([message, errorCode(message)]).toEqual([message, code]);
  expect(errorCode('something else')).toBeUndefined();
});
