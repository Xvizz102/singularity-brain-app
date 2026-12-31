/** Старые чаты становятся тредами проекта «Личное». Исходные файлы остаются и копируются в chats.backup. */
import { cpSync, existsSync, readdirSync, readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import type { ModelRef, Project } from '../shared/agents';
import type { Chat, ProviderId } from '../shared/types';
import type { Runtime } from './runtime';
import { UUID } from './store';

export const PERSONAL = 'Личное';

function modelOf(chat: Chat): ModelRef {
  const last = [...chat.messages].reverse().find((m) => m.model)?.model ?? '';
  const slash = last.indexOf('/');
  return slash > 0 ? { provider: last.slice(0, slash) as ProviderId, model: last.slice(slash + 1) } : { provider: 'claude-code', model: 'default' };
}

export function ensurePersonal(runtime: Runtime, data: string): Project {
  const existing = runtime.personalId();
  const project = existing ? runtime.project(existing) : runtime.createProject(PERSONAL, undefined, true);
  const old = join(data, 'chats');
  if (!existsSync(old)) return project;
  // Копия делается до переноса и не перезаписывается при повторе после сбоя.
  const backup = join(data, 'chats.backup');
  if (!existsSync(backup)) cpSync(old, backup, { recursive: true });
  let complete = true;
  for (const file of readdirSync(old).filter((f) => f.endsWith('.json'))) {
    const id = file.slice(0, -5);
    try {
      const chat = JSON.parse(readFileSync(join(old, file), 'utf8')) as Chat;
      if (!UUID.test(id) || !Array.isArray(chat.messages)) throw new Error('не чат');
      runtime.importThread(project.id, id, chat.title || 'Чат', chat.messages, chat.updatedAt || Date.now(), modelOf(chat));
    } catch {
      complete = false;
    }
  }
  // Перенесённое не должно воскресать после удаления. Непрочитанное остаётся на месте.
  if (complete) renameSync(old, join(data, `chats.migrated-${Date.now()}`));
  return project;
}
