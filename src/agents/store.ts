/** Проекты, агенты и правки файлов на диске. Запись атомарная, прошлая версия остаётся в .bak. */
import {
  closeSync, existsSync, fsyncSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, writeSync,
} from 'node:fs';
import { join } from 'node:path';
import type { Agent, FileEdit, Id, Project, SwarmSettings } from '../shared/agents';
import type { SwarmRecord } from './swarm';
import type { ChatMessage } from '../shared/types';

export interface ProjectRecord extends Project {
  coordinatorId: Id;
  personal?: boolean;
  /** Всего потрачено токенов, включая удалённых агентов. */
  used: number;
  /** Команды и адреса, которые человек разрешил всегда. Страница их менять не может. */
  allowedCommands: string[];
  allowedHosts: string[];
}

export interface AgentRecord extends Agent {
  /** Сообщения, ждущие следующего хода. */
  inbox: ChatMessage[];
  /** Создан другим агентом: итог уходит родителю. */
  reports?: boolean;
  /** Участник роя: чей рой и кем в нём работает. */
  swarmId?: Id;
  swarmRole?: 'worker' | 'reviewer';
  /** Разовый выбор режима у поля ввода. */
  swarm?: SwarmSettings;
  /** Выданы скиллы: по базе сам не ищет. */
  skilled?: boolean;
  /** Недописанный ответ: переживает падение приложения. */
  draft?: ChatMessage;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const safe = (id: string): string => {
  if (!UUID.test(id)) throw new Error('Неверный id');
  return id;
};

export function writeAtomic(path: string, text: string): void {
  const fd = openSync(`${path}.tmp`, 'w', 0o600);
  try {
    writeSync(fd, text);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  // Между двумя переименованиями основной файл может отсутствовать: тогда читается .bak.
  if (existsSync(path)) renameSync(path, `${path}.bak`);
  renameSync(`${path}.tmp`, path);
}

export function readRecovering<T>(path: string): T | undefined {
  for (const candidate of [path, `${path}.bak`]) {
    try {
      return JSON.parse(readFileSync(candidate, 'utf8')) as T;
    } catch { /* повреждён или нет: пробуем копию */ }
  }
  return undefined;
}

/** Имена записей в папке: основной файл или только его копия. */
const records = (dir: string): string[] =>
  existsSync(dir)
    ? [...new Set(readdirSync(dir).flatMap((f) => /^(.+)\.json(\.bak)?$/.exec(f)?.[1] ?? []))].filter((id) => UUID.test(id))
    : [];

export class AgentStore {
  constructor(readonly dir: string) {}

  private project(id: Id): string { return join(this.dir, safe(id)); }

  loadProjects(): ProjectRecord[] {
    if (!existsSync(this.dir)) return [];
    return readdirSync(this.dir).filter((id) => UUID.test(id))
      .flatMap((id) => readRecovering<ProjectRecord>(join(this.project(id), 'project.json')) ?? []);
  }

  saveProject(p: ProjectRecord): void {
    mkdirSync(this.project(p.id), { recursive: true });
    writeAtomic(join(this.project(p.id), 'project.json'), JSON.stringify(p));
  }

  removeProject(id: Id): void { rmSync(this.project(id), { recursive: true, force: true }); }

  loadAgents(projectId: Id): AgentRecord[] {
    const dir = join(this.project(projectId), 'agents');
    return records(dir).flatMap((id) => readRecovering<AgentRecord>(join(dir, `${id}.json`)) ?? []);
  }

  saveAgent(a: AgentRecord): void {
    const dir = join(this.project(a.projectId), 'agents');
    mkdirSync(dir, { recursive: true });
    writeAtomic(join(dir, `${safe(a.id)}.json`), JSON.stringify(a));
  }

  removeAgent(projectId: Id, id: Id): void {
    const path = join(this.project(projectId), 'agents', `${safe(id)}.json`);
    for (const p of [path, `${path}.bak`, `${path}.tmp`]) rmSync(p, { force: true });
  }

  saveSwarm(s: SwarmRecord): void {
    const dir = join(this.project(s.projectId), 'swarms');
    mkdirSync(dir, { recursive: true });
    writeAtomic(join(dir, `${safe(s.id)}.json`), JSON.stringify(s));
  }

  loadSwarms(projectId: Id): SwarmRecord[] {
    const dir = join(this.project(projectId), 'swarms');
    return records(dir).flatMap((id) => readRecovering<SwarmRecord>(join(dir, `${id}.json`)) ?? []);
  }

  saveEdit(edit: FileEdit): void {
    const dir = join(this.project(edit.projectId), 'edits');
    mkdirSync(dir, { recursive: true });
    writeAtomic(join(dir, `${safe(edit.id)}.json`), JSON.stringify(edit));
  }

  getEdit(projectId: Id, id: Id): FileEdit | undefined {
    return readRecovering<FileEdit>(join(this.project(projectId), 'edits', `${safe(id)}.json`));
  }

  listEdits(projectId: Id): FileEdit[] {
    const dir = join(this.project(projectId), 'edits');
    return records(dir).flatMap((id) => this.getEdit(projectId, id) ?? []).sort((a, b) => a.createdAt - b.createdAt);
  }
}
