import { z } from 'zod';
import type { Ecosystem, PackChannels } from '../shared/packs';
import { defaultSources, compare, searchAll } from './search';
import { withCode } from './errors';
import { clean, EditedError } from './install';
import { installWithConsent, type PacksDeps } from './tools';

export type Handle = <S extends z.ZodType>(channel: string, schema: S, fn: (input: z.infer<S>) => unknown) => void;

const id = z.string().regex(/^[0-9a-f-]{36}$/);
const sources = z.array(z.enum(['github', 'npm', 'pypi', 'crates', 'mcp', 'godot'] satisfies Ecosystem[]));
const candidate = z.looseObject({ source: sources.element, name: z.string().max(300), version: z.string().max(100).optional(), description: z.string() });
const target = z.object({ stack: z.enum(['npm', 'python', 'godot', 'mcp']), name: z.string().max(500), version: z.string().max(200).optional() });

export function registerIpc(register: Handle, d: PacksDeps): void {
  const { skills, packs, installer } = d;
  const handle = <C extends keyof PackChannels, S extends z.ZodType>(
    channel: C, schema: S, fn: (input: z.infer<S>) => PackChannels[C]['output'] | Promise<PackChannels[C]['output']>,
  ) => register(channel, schema, async (input: z.infer<S>) => {
    try {
      return await fn(input);
    } catch (e) {
      throw withCode(e);
    }
  });
  const changed = <T>(what: 'skills' | 'packs' | 'installs', value: T): T => { d.emit({ type: 'changed', what }); return value; };
  const searches = new Map<string, AbortController>();
  const planned = new Map<string, string>();

  handle('skill:list', z.undefined(), () => ({ skills: skills.list(), settings: skills.settings() }));
  handle('skill:get', id, (s) => skills.detail(s));
  handle('skill:save', z.object({ id, description: z.string().min(1).max(1024), body: z.string().min(1).max(60_000) }),
    async (a) => changed('skills', await skills.save(a.id, a.description, a.body)));
  handle('skill:accept', id, (s) => changed('skills', skills.accept(s)));
  handle('skill:reject', id, (s) => changed('skills', skills.reject(s)));
  handle('skill:rollback', z.object({ id, version: z.number().int() }), (a) => changed('skills', skills.rollback(a.id, a.version)));
  handle('skill:state', z.object({ id, state: z.enum(['draft', 'active', 'off']) }), (a) => changed('skills', skills.setState(a.id, a.state)));
  handle('skill:remove', id, (s) => changed('skills', skills.remove(s)));
  handle('skill:settings', z.object({ auto: z.boolean(), askAlways: z.array(id) }), async (value) => {
    if (value.auto && !skills.settings().auto &&
      !(await d.confirm('Включать новые скиллы без вопроса?', 'Скиллы из чужих репозиториев и из сети всё равно будут спрашивать.', 'Включить'))) return skills.settings();
    skills.setSettings(value);
    return changed('skills', value);
  });

  handle('pack:list', z.undefined(), () => packs.list().map((p) => packs.info(p)));
  handle('pack:preview', z.string().max(500), (url) => packs.preview(url));
  handle('pack:add', id, (staged) => changed('packs', packs.info(packs.add(staged, true))));
  handle('pack:notes', id, (pack) => packs.notes(pack).map((n) => ({ title: n.title, stale: n.stale, markdown: packs.renderNote(pack, n) })));
  handle('pack:checkUpdate', id, (pack) => packs.checkUpdate(pack));
  handle('pack:applyUpdate', z.object({ id, staged: id }), (a) => changed('packs', packs.info(packs.applyUpdate(a.id, a.staged))));
  handle('pack:projects', z.object({ id, projects: z.array(z.string()).nullable() }), (a) => changed('packs', packs.info(packs.setProjects(a.id, a.projects))));
  handle('pack:remove', id, (pack) => changed('packs', packs.remove(pack)));
  handle('pack:scripts', z.object({ id, allow: z.boolean() }), async (a) => {
    const pack = packs.get(a.id);
    if (a.allow && !(await d.confirm(`Разрешить скрипты из «${clean(pack.name, 80)}»?`, pack.found.scripts.slice(0, 20).map((s) => clean(s)).join('\n'), 'Разрешить'))) return packs.info(pack);
    return changed('packs', packs.info(packs.allowScripts(a.id, a.allow)));
  });

  handle('plugin:search', z.object({ requestId: id, query: z.string().min(1).max(200), sources: sources.optional(), language: z.string().max(40).optional(), godotVersion: z.string().max(10).optional() }), async (a) => {
    const abort = new AbortController();
    searches.set(a.requestId, abort);
    const cancellable: typeof fetch = (url, init) => fetch(url, { ...init, signal: AbortSignal.any([abort.signal, ...(init?.signal ? [init.signal] : [])]) });
    try {
      return await searchAll(defaultSources(cancellable), a.query, { limit: 6, language: a.language, godotVersion: a.godotVersion }, a.sources);
    } finally {
      searches.delete(a.requestId);
    }
  });
  handle('plugin:cancel', id, (request) => searches.get(request)?.abort());
  handle('plugin:compare', z.array(candidate).min(2).max(4), (list) => compare(list, list));

  handle('install:plan', z.object({ projectId: z.string(), target }), async (a) => {
    const dir = d.projectDir(a.projectId);
    if (!dir) throw new Error('The project has no folder to install into');
    const plan = await installer.plan(dir, a.target);
    planned.set(plan.id, a.projectId);
    return plan;
  });
  handle('install:run', id, async (planId) => {
    const plan = installer.get(planId);
    if (!plan) throw new Error('Plan expired, make a new one');
    return (await installWithConsent(d, plan, planned.get(planId))).installed;
  });
  handle('install:cancel', id, (planId) => installer.cancel(planId));
  handle('install:history', z.string(), (projectId) => {
    const dir = d.projectDir(projectId);
    return dir ? installer.history(dir).map((r) => ({ id: r.plan.id, at: r.at, plan: r.plan })) : [];
  });
  handle('install:rollback', id, async (planId) => {
    const record = installer.history().find((r) => r.plan.id === planId);
    if (!record) throw new Error('No such install');
    if (!(await d.confirm(`Откатить ${clean(record.plan.name, 80)}?`, clean(record.plan.changes.join(', '), 500), 'Откатить'))) return;
    try {
      await installer.rollback(planId);
    } catch (e) {
      if (!(await d.confirm('Всё равно откатить?', e instanceof EditedError ? `После установки изменены файлы: ${clean(e.files.join(', '), 800)}. Откат затрёт эти правки.` : clean((e as Error).message, 1000), 'Затереть правки и откатить'))) return;
      await installer.rollback(planId, true);
    }
    changed('installs', undefined);
  });
}
