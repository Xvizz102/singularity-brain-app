import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { safePath, unzip, untar, type Entry } from './archive';
import { resolveCommit, parseRepo } from './github';
import { getBytes, getJson, sha256, type Fetch } from './net';
import { npmDetails, pypiDetails, NPM_NAME, PYPI_NAME, VERSION } from './search';

import type { InstallPlan, InstallTarget as Target, Stack } from '../shared/packs';
export type { InstallPlan, Target, Stack };

export interface Record_ {
  plan: InstallPlan;
  /** pending: установка начата и не закончена (или приложение закрыли посреди неё). */
  status: 'pending' | 'done';
  /** Путь в проекте -> имя копии в папке журнала; null: файла не было. */
  before: Record<string, string | null>;
  /** Хеши файлов сразу после установки. */
  after: Record<string, string | null>;
  extra: any;
  at: number;
}

/** Файлы меняли после установки: агенту уходит английский текст, окно пишет своё по списку. */
export class EditedError extends Error {
  constructor(readonly files: string[]) { super(`Files changed after install: ${files.join(', ')}. Rollback would overwrite them.`); }
}

export type Run = (cmd: string, args: string[], cwd: string, env?: Record<string, string>) => Promise<string>;

export const run: Run = (cmd, args, cwd, env) => new Promise((resolve, reject) => {
  // npm на Windows это .cmd, ему нужен cmd.exe. Имена и версии проверены регулярками до этого места.
  const [file, argv] = process.platform === 'win32' && cmd === 'npm' ? ['cmd.exe', ['/d', '/s', '/c', 'npm', ...args]] : [cmd, args];
  execFile(file, argv, { cwd, env: { ...process.env, ...env }, timeout: 600_000, maxBuffer: 20e6, windowsHide: true },
    (error, stdout, stderr) => (error ? reject(new Error(`${cmd} ${args[0]}: ${(stderr || stdout || error.message).slice(-600)}`)) : resolve(stdout)));
});

/** Путь внутри проекта, ни один существующий кусок которого не уводит ссылкой наружу. */
export function inside(dir: string, rel: string): string {
  const root = realpathSync(dir);
  const target = join(root, ...safePath(rel).split('/'));
  for (let probe = target; probe !== root; probe = dirname(probe)) {
    let link = false;
    try { link = lstatSync(probe).isSymbolicLink(); } catch { continue; }
    if (link || !(realpathSync(probe) + sep).startsWith(root + sep)) throw new Error(`Path leaves the project: ${rel}`);
  }
  return target;
}

/** Записи lock-файла, которые скачаны не из официального реестра. */
function outsideRegistry(dir: string): string[] {
  if (!existsSync(join(dir, 'package-lock.json'))) return [];
  const lock = JSON.parse(readFileSync(inside(dir, 'package-lock.json'), 'utf8'));
  return Object.entries((lock.packages ?? {}) as Record<string, { resolved?: string; link?: boolean }>)
    .filter(([, p]) => p.resolved && !p.link && !p.resolved.startsWith('https://registry.npmjs.org/')).map(([name]) => name);
}

const hashOrNull = (path: string): string | null => (existsSync(path) ? sha256(readFileSync(path)) : null);

interface Adapter {
  plan(dir: string, target: Target): Promise<{ plan: Omit<InstallPlan, 'id' | 'dir'>; payload?: any }>;
  /** Текстовые файлы, которые сохраняются до установки и возвращаются при откате. */
  files(plan: InstallPlan, payload: any): string[];
  /** Что понадобится для отката: собирается до первого изменения и сразу ложится в журнал. */
  prepare(plan: InstallPlan, payload: any): Promise<any>;
  apply(plan: InstallPlan, payload: any, allowScripts: boolean): Promise<void>;
  verify(plan: InstallPlan, payload: any): Promise<string>;
  /** Уборка того, что не лежит в files(). Вызывается после возврата файлов. */
  undo(plan: InstallPlan, extra: any): Promise<void>;
}

export interface InstallerOptions { journal: string; run?: Run; fetcher?: Fetch; python?: string }

export class Installer {
  private plans = new Map<string, { plan: InstallPlan; payload: any }>();
  private run: Run;
  private running = new Set<string>();
  private adapters: Record<Stack, Adapter>;

  constructor(private o: InstallerOptions) {
    this.run = o.run ?? run;
    this.adapters = { npm: this.npm(), python: this.python(), godot: this.godot(), mcp: this.mcp() };
  }

  get(id: string): InstallPlan | undefined { return this.plans.get(id)?.plan; }
  cancel(id: string): void { this.plans.delete(id); }

  /** Только читает: ничего в проекте не меняется. */
  async plan(dir: string, target: Target): Promise<InstallPlan> {
    const root = realpathSync(dir);
    const { plan, payload } = await this.adapters[target.stack].plan(root, target);
    const full: InstallPlan = { ...plan, id: randomUUID(), dir: root };
    this.plans.set(full.id, { plan: full, payload });
    return full;
  }

  /** Вызывать только после согласия человека. Любая ошибка откатывает всё. */
  async apply(id: string, allowScripts: boolean): Promise<string> {
    const stored = this.plans.get(id);
    if (!stored) throw new Error('Plan expired, make a new one');
    this.plans.delete(id);
    const { plan, payload } = stored;
    if (plan.scripts.length && !allowScripts) throw new Error('This package cannot be installed without running its scripts');
    const adapter = this.adapters[plan.stack];
    const names = adapter.files(plan, payload);
    const extra = await adapter.prepare(plan, payload);
    mkdirSync(this.folder(id), { recursive: true });
    const before = Object.fromEntries(names.map((f, i) => {
      const path = inside(plan.dir, f);
      if (!existsSync(path)) return [f, null];
      copyFileSync(path, join(this.folder(id), String(i)));
      return [f, String(i)];
    }));
    const record: Record_ = { plan, status: 'pending', before, after: {}, extra, at: Date.now() };
    this.save(record);
    this.running.add(id);
    try {
      await adapter.apply(plan, payload, allowScripts);
      const report = await adapter.verify(plan, payload);
      const after = Object.fromEntries(names.map((f) => [f, hashOrNull(inside(plan.dir, f))]));
      this.save({ ...record, status: 'done', after });
      return report;
    } catch (e) {
      const cause = (e as Error).message;
      try {
        await this.revert(record);
      } catch (undo) {
        throw new Error(`Install failed (${cause}) and so did the restore: ${(undo as Error).message}. Rollback can be retried.`);
      }
      throw new Error(`Install aborted, project restored: ${cause}`);
    } finally {
      this.running.delete(id);
    }
  }

  private folder(id: string): string {
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('Invalid install id');
    return join(this.o.journal, id);
  }

  private save(record: Record_): void {
    const path = join(this.folder(record.plan.id), 'record.json');
    writeFileSync(`${path}.tmp`, JSON.stringify(record), { mode: 0o600 });
    renameSync(`${path}.tmp`, path);
  }

  history(dir?: string): Record_[] {
    if (!existsSync(this.o.journal)) return [];
    const root = dir && existsSync(dir) ? realpathSync(dir) : dir;
    return readdirSync(this.o.journal)
      .flatMap((id) => {
        try { return [JSON.parse(readFileSync(join(this.o.journal, id, 'record.json'), 'utf8')) as Record_]; } catch { return []; }
      })
      .filter((r) => !root || r.plan.dir === root)
      .sort((a, b) => b.at - a.at);
  }

  /** Начатые и не законченные установки: при запуске приложение предлагает их откатить. */
  unfinished(): Record_[] {
    return this.history().filter((r) => r.status === 'pending' && !this.running.has(r.plan.id));
  }

  /** force: человек согласен потерять свои правки в этих файлах после установки. */
  async rollback(id: string, force = false): Promise<void> {
    const record = this.history().find((r) => r.plan.id === id);
    if (!record) throw new Error('No such install');
    if (this.running.has(id)) throw new Error('Install still running');
    // У незаконченной установки нет состояния «после», сравнивать не с чем.
    if (record.status === 'done' && !force) {
      const edited = Object.keys(record.after).filter((f) => hashOrNull(inside(record.plan.dir, f)) !== record.after[f]);
      if (edited.length) throw new EditedError(edited.slice(0, 20));
    }
    await this.revert(record);
  }

  /** Журнал удаляется только после полного отката: иначе его можно повторить. */
  private async revert({ plan, before, extra }: Record_): Promise<void> {
    for (const [file, copy] of Object.entries(before)) {
      const path = inside(plan.dir, file);
      if (copy === null) rmSync(path, { force: true });
      else {
        mkdirSync(dirname(path), { recursive: true });
        copyFileSync(join(this.folder(plan.id), copy), path);
      }
    }
    await this.adapters[plan.stack].undo(plan, extra);
    rmSync(this.folder(plan.id), { recursive: true, force: true });
  }

  private npm(): Adapter {
    const flags = ['--registry=https://registry.npmjs.org/', '--no-audit', '--no-fund'];
    const FILES = ['package.json', 'package-lock.json'];
    return {
      plan: async (dir, { name, version }) => {
        for (const other of ['yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', 'bun.lock']) {
          if (existsSync(join(dir, other))) throw new Error(`Project uses ${other}: only npm is supported`);
        }
        const d = await npmDetails(name, version, this.o.fetcher);
        const scripts = ['preinstall', 'install', 'postinstall'].flatMap((s) => (d.v.scripts?.[s] ? [`${s}: ${d.v.scripts[s]}`] : []));
        const spec = `${name}@${d.version}`;
        return {
          payload: { integrity: d.v.dist.integrity as string, hadModules: existsSync(join(dir, 'node_modules')), outside: outsideRegistry(dir) },
          plan: {
            stack: 'npm', name, version: d.version, downloads: [d.v.dist.tarball, 'и зависимости из registry.npmjs.org'],
            changes: [...FILES, 'node_modules/'], commands: [`npm install ${spec} --save-exact --ignore-scripts`, ...(scripts.length ? [`npm rebuild ${name}`] : [])],
            hash: d.v.dist.integrity, scripts, repo: d.v.repository?.url?.replace(/^git\+|\.git$/g, ''),
            notes: ['Скрипты зависимостей не запускаются', ...(existsSync(join(dir, '.npmrc')) ? ['В проекте есть .npmrc: он может отправить зависимости в другой реестр'] : [])],
          },
        };
      },
      files: () => FILES,
      prepare: async (_plan, payload) => ({ hadModules: payload.hadModules }),
      apply: async (plan, _payload, allowScripts) => {
        await this.run('npm', ['install', `${plan.name}@${plan.version}`, '--save-exact', '--ignore-scripts', ...flags], plan.dir);
        if (allowScripts && plan.scripts.length) await this.run('npm', ['rebuild', plan.name, '--ignore-scripts=false', ...flags], plan.dir);
      },
      verify: async (plan, payload) => {
        const lock = JSON.parse(readFileSync(inside(plan.dir, 'package-lock.json'), 'utf8'));
        const entry = lock.packages?.[`node_modules/${plan.name}`];
        if (entry?.version !== plan.version || entry.integrity !== payload.integrity) throw new Error('package-lock.json version or hash differs from the plan');
        const foreign = outsideRegistry(plan.dir).filter((k) => !payload.outside.includes(k));
        if (foreign.length) throw new Error(`Dependencies from outside registry.npmjs.org: ${foreign.slice(0, 5).join(', ')}`);
        const skipped = Object.entries(lock.packages as Record<string, any>).filter(([, p]) => p.hasInstallScript).map(([k]) => k.replace(/^.*node_modules\//, ''));
        return `${plan.name}@${plan.version} installed, hash verified${skipped.length ? `. Packages with scripts (not run without consent): ${skipped.join(', ')}` : ''}`;
      },
      undo: async (plan, extra) => {
        if (!extra.hadModules) return rmSync(join(plan.dir, 'node_modules'), { recursive: true, force: true });
        if (!existsSync(join(plan.dir, 'package.json'))) return;
        const locked = existsSync(join(plan.dir, 'package-lock.json'));
        await this.run('npm', ['install', '--ignore-scripts', ...(locked ? [] : ['--no-package-lock']), ...flags], plan.dir);
      },
    };
  }

  private python(): Adapter {
    const LOCK = 'requirements.brain.txt';
    const env = { PIP_CONFIG_FILE: process.platform === 'win32' ? 'nul' : '/dev/null', PIP_INDEX_URL: 'https://pypi.org/simple', PIP_DISABLE_PIP_VERSION_CHECK: '1' };
    const venvPython = (dir: string) => join(dir, '.venv', ...(process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python']));
    const system = () => this.o.python ?? (process.platform === 'win32' ? 'python' : 'python3');
    const pip = (dir: string, args: string[]) => this.run(venvPython(dir), ['-I', '-m', 'pip', ...args], dir, env);
    const freeze = async (dir: string): Promise<Record<string, string>> =>
      Object.fromEntries((JSON.parse(await pip(dir, ['list', '--format=json'])) as { name: string; version: string }[]).map((p) => [p.name, p.version]));
    return {
      plan: async (dir, { name, version }) => {
        const d = await pypiDetails(name, version, this.o.fetcher);
        const v = d.info.version as string;
        if (!PYPI_NAME.test(name) || !VERSION.test(v)) throw new Error('Invalid name or version');
        const wheel = d.urls.some((u: any) => u.packagetype === 'bdist_wheel');
        const sdist = d.urls.find((u: any) => u.packagetype === 'sdist');
        // Разрешение зависимостей только по wheel: оно не выполняет чужой код.
        let items: { name: string; version: string; url: string; hash: string }[] = [];
        if (wheel) {
          const temp = join(this.o.journal, `resolve-${randomUUID()}`);
          mkdirSync(temp, { recursive: true });
          try {
            const report = JSON.parse(await this.run(system(), ['-I', '-m', 'pip', 'install', '--dry-run', '--ignore-installed', '--only-binary=:all:', '--quiet', '--report', '-', `${name}==${v}`], temp, env));
            items = report.install.map((i: any) => ({
              name: i.metadata.name, version: i.metadata.version, url: i.download_info.url, hash: i.download_info.archive_info.hashes.sha256,
            }));
          } finally {
            rmSync(temp, { recursive: true, force: true });
          }
        } else if (!sdist) throw new Error('This version has no installable files');
        const hadVenv = existsSync(join(dir, '.venv'));
        return {
          payload: { items, hadVenv, sdist: sdist?.digests.sha256 },
          plan: {
            stack: 'python', name, version: v, downloads: wheel ? items.map((i) => i.url) : [sdist.url],
            changes: [LOCK, hadVenv ? '.venv/' : '.venv/ (будет создана)'],
            commands: [...(hadVenv ? [] : [`${system()} -m venv .venv`]), wheel ? `pip install --require-hashes --no-deps -r ${LOCK}` : `pip install ${name}==${v}`],
            hash: wheel ? sha256(items.map((i) => i.hash).join()) : sdist.digests.sha256,
            scripts: wheel ? [] : [`сборка из исходников ${name} выполняет код пакета; зависимости не закреплены по хешу`],
            notes: [], repo: Object.values(d.info.project_urls ?? {}).find((u) => /github\.com/.test(String(u))) as string | undefined,
          },
        };
      },
      files: () => [LOCK],
      prepare: async (plan, payload) => ({ hadVenv: payload.hadVenv, ...(payload.hadVenv ? { packages: await freeze(plan.dir) } : {}) }),
      apply: async (plan, payload) => {
        if (!payload.hadVenv) await this.run(system(), ['-I', '-m', 'venv', '.venv'], plan.dir);
        const lockPath = inside(plan.dir, LOCK);
        if (!payload.items.length) {
          writeFileSync(lockPath, `${plan.name}==${plan.version} --hash=sha256:${payload.sdist}\n`);
          await pip(plan.dir, ['install', `${plan.name}==${plan.version}`]);
          return;
        }
        const lines = new Map<string, string>(
          (existsSync(lockPath) ? readFileSync(lockPath, 'utf8').split('\n') : []).filter(Boolean).map((l) => [l.split('==')[0].toLowerCase(), l]));
        const fresh = payload.items.map((i: any) => `${i.name}==${i.version} --hash=sha256:${i.hash}`);
        for (const l of fresh) lines.set(l.split('==')[0].toLowerCase(), l);
        // pip читает только пакеты этого плана: файл в проекте мог написать кто угодно.
        mkdirSync(this.o.journal, { recursive: true });
        const request = join(this.o.journal, `requirements-${plan.id}.txt`);
        writeFileSync(request, `${fresh.join('\n')}\n`);
        try {
          await pip(plan.dir, ['install', '--require-hashes', '--no-deps', '--only-binary=:all:', '-r', request]);
        } finally {
          rmSync(request, { force: true });
        }
        writeFileSync(lockPath, `${[...lines.values()].join('\n')}\n`);
      },
      verify: async (plan) => {
        const have = await freeze(plan.dir);
        const key = (n: string) => n.toLowerCase().replace(/[-_.]+/g, '-');
        const found = Object.entries(have).find(([n]) => key(n) === key(plan.name));
        if (found?.[1] !== plan.version) throw new Error('Package did not appear in .venv');
        await pip(plan.dir, ['check']);
        return `${plan.name} ${plan.version} installed into .venv, pip check clean`;
      },
      undo: async (plan, extra) => {
        if (!extra.hadVenv) return rmSync(join(plan.dir, '.venv'), { recursive: true, force: true });
        if (!extra.packages) return;
        const now = await freeze(plan.dir);
        const added = Object.keys(now).filter((n) => !(n in extra.packages));
        if (added.length) await pip(plan.dir, ['uninstall', '-y', ...added]);
        const changed = Object.entries(extra.packages as Record<string, string>).filter(([n, v]) => now[n] !== v).map(([n, v]) => `${n}==${v}`);
        if (changed.length) await pip(plan.dir, ['install', '--no-deps', '--only-binary=:all:', ...changed]);
      },
    };
  }

  private godot(): Adapter {
    /** name: id в Godot Asset Library или адрес репозитория GitHub. */
    const fetchArchive = async (name: string, version?: string) => {
      const isAddon = (p: string) => /(^|\/)addons\//.test(p);
      if (/^\d+$/.test(name)) {
        const a = await getJson(`https://godotengine.org/asset-library/api/asset/${name}`, {}, this.o.fetcher);
        const bytes = await getBytes(a.download_url, 600e6, {}, this.o.fetcher);
        return { bytes, url: a.download_url as string, version: String(a.version_string), repo: a.browse_url as string, entries: unzip(bytes, isAddon).entries };
      }
      const repo = parseRepo(name);
      const commit = await resolveCommit({ ...repo, ref: version ?? repo.ref }, this.o.fetcher);
      const url = `https://codeload.github.com/${repo.owner}/${repo.repo}/tar.gz/${commit}`;
      const bytes = await getBytes(url, 600e6, {}, this.o.fetcher);
      const { entries } = await untar(bytes, isAddon, { compressed: 600e6, total: 3e9, files: 60_000, file: 200e6, kept: 800e6, ratio: 120 });
      return { bytes, url, version: commit, repo: `https://github.com/${repo.owner}/${repo.repo}`, entries };
    };
    return {
      plan: async (dir, { name, version }) => {
        if (!existsSync(join(dir, 'project.godot'))) throw new Error('No project.godot in the folder');
        const a = await fetchArchive(name, version);
        // Берём только addons/: остальное в архиве это примеры, они не должны попасть в проект.
        const files = a.entries.flatMap((e: Entry) => {
          const at = e.path.search(/(^|\/)addons\//);
          if (at < 0) return [];
          if (!e.data) throw new Error(`Addon file is too large: ${e.path}`);
          return [{ path: e.path.slice(at).replace(/^\//, ''), data: e.data }];
        });
        if (!files.length) throw new Error('Archive has no addons/ folder');
        const taken = files.filter((f) => existsSync(inside(dir, f.path))).map((f) => f.path);
        const addons = [...new Set(files.map((f) => f.path.split('/').slice(0, 2).join('/')))];
        const native = files.some((f) => /\.gdextension$/.test(f.path));
        return {
          payload: { files },
          plan: {
            stack: 'godot', name, version: a.version, downloads: [a.url],
            changes: [`${files.length} файлов в ${addons.join(', ')}`, ...(taken.length ? [`перезапишет ${taken.length} существующих (копии сохранятся)`] : [])],
            commands: [], hash: sha256(a.bytes), scripts: [], repo: a.repo,
            notes: [
              native ? 'Это GDExtension: редактор Godot загрузит его нативные библиотеки при открытии проекта' : 'Плагин включается вручную в настройках проекта Godot',
            ],
          },
        };
      },
      files: (_plan, payload) => payload.files.map((f: Entry) => f.path),
      prepare: async (plan, payload) => {
        const dirs = new Set<string>();
        for (const f of payload.files as { path: string }[]) {
          for (let d = dirname(inside(plan.dir, f.path)); !existsSync(d); d = dirname(d)) dirs.add(relative(plan.dir, d));
        }
        return { dirs: [...dirs] };
      },
      apply: async (plan, payload) => {
        for (const f of payload.files as { path: string; data: Buffer }[]) {
          const path = inside(plan.dir, f.path);
          mkdirSync(dirname(path), { recursive: true });
          writeFileSync(path, f.data);
        }
      },
      verify: async (plan, payload) => {
        for (const f of payload.files as { path: string; data: Buffer }[]) {
          if (sha256(readFileSync(inside(plan.dir, f.path))) !== sha256(f.data)) throw new Error(`File was not fully written: ${f.path}`);
        }
        return `Copied ${payload.files.length} files, hashes verified`;
      },
      undo: async (plan, extra) => {
        for (const dir of [...new Set<string>(extra.dirs ?? [])].sort((a, b) => b.length - a.length)) {
          try { rmdirSync(join(plan.dir, dir)); } catch { /* там появилось чужое: не трогаем */ }
        }
      },
    };
  }

  private mcp(): Adapter {
    const FILE = '.mcp.json';
    return {
      plan: async (dir, { name, version }) => {
        // name: имя пакета npm с MCP-сервером или https-адрес удалённого сервера.
        const remote = name.startsWith('https://');
        const d = remote ? undefined : await npmDetails(name, version, this.o.fetcher);
        if (!remote && !NPM_NAME.test(name)) throw new Error('Invalid package name');
        const key = (remote ? new URL(name).hostname : name).replace(/[^a-z0-9]+/gi, '_').slice(0, 30).toLowerCase();
        const current = existsSync(join(dir, FILE)) ? JSON.parse(readFileSync(inside(dir, FILE), 'utf8')) : {};
        if (current.mcpServers?.[key]) throw new Error(`Server "${key}" already exists in ${FILE}`);
        const server = remote ? { type: 'http', url: new URL(name).href } : { command: 'npx', args: ['-y', '--ignore-scripts', `${name}@${d!.version}`] };
        return {
          payload: { key, server },
          plan: {
            stack: 'mcp', name, version: d?.version ?? 'remote', downloads: d ? [`${d.v.dist.tarball} (при первом запуске сервера)`] : [],
            changes: [FILE], commands: d ? [`при запуске сервера: npx -y --ignore-scripts ${name}@${d.version}`] : [],
            hash: d?.v.dist.integrity ?? sha256(name), scripts: [], repo: d?.v.repository?.url?.replace(/^git\+|\.git$/g, ''),
            notes: [remote ? `Агенты будут отправлять запросы на ${name}` : 'Сервер это программа с правами пользователя. Запустится после отдельного подключения'],
          },
        };
      },
      files: () => [FILE],
      prepare: async () => ({}),
      apply: async (plan, payload) => {
        const path = inside(plan.dir, FILE);
        const config = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
        config.mcpServers = { ...config.mcpServers, [payload.key]: payload.server };
        writeFileSync(path, `${JSON.stringify(config, null, 2)}\n`);
      },
      verify: async (plan, payload) => {
        if (!JSON.parse(readFileSync(inside(plan.dir, FILE), 'utf8')).mcpServers?.[payload.key]) throw new Error('Server entry was not written');
        return `Server "${payload.key}" added to ${FILE}. Not tested until it connects`;
      },
      undo: async () => {},
    };
  }
}

/** Чужой текст для окна подтверждения: одна строка, без управляющих и разворачивающих символов, не длиннее max. */
export const clean = (value: string, max = 200): string => {
  const line = value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').replace(/\s+/g, ' ').trim();
  return line.length > max ? `${line.slice(0, max)}… (ещё ${line.length - max} знаков)` : line;
};
const list = (items: string[], shown: number, max = 200): string =>
  [...items.slice(0, shown).map((i) => clean(i, max)), ...(items.length > shown ? [`и ещё ${items.length - shown}`] : [])].join('\n  ');

export const describePlan = (p: InstallPlan): string => [
  // Первой строкой: длинный хвост не должен вытолкнуть предупреждение за экран.
  ...(p.scripts.length ? [`ВНИМАНИЕ, выполнится код пакета:\n  ${list(p.scripts, 4, 160)}`] : []),
  `${p.stack}: ${clean(p.name)} ${clean(p.version, 60)}`,
  `Папка: ${clean(p.dir, 300)}`,
  `Скачается:\n  ${list(p.downloads, 8)}`,
  `Изменится: ${clean(p.changes.join(', '), 300)}`,
  p.commands.length ? `Команды: ${clean(p.commands.join('; '), 400)}` : 'Команды не выполняются',
  `Хеш: ${clean(p.hash, 100)}`,
  ...p.notes.slice(0, 4).map((n) => clean(n)),
  p.repo ? `После установки соберу заметки из ${clean(p.repo)}` : '',
].filter(Boolean).join('\n');
