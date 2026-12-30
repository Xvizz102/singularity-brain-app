/**
 * Скиллы, наборы знаний, поиск и установка плагинов: типы и IPC-каналы.
 * Все вызовы ipcRenderer.invoke, события по PACK_EVENT. Согласие на установку, скрипты и откат
 * принимает только диалог главного процесса: канала «разрешить» у страницы нет.
 */
import type { Id, Skill } from './agents';

export interface SkillInfo extends Omit<Skill, 'body'> {
  /** Вырос из чужого текста: сам не включается. */
  tainted: boolean;
  versions: number[];
  /** Предложенная агентом версия, ещё не принятая. */
  pending?: { version: number; reason: string };
  /** Пройдены ли сохранённые примеры: старой и новой версией. Нет поля: не проверялось. */
  comparison?: { before: boolean[]; after: boolean[]; better: boolean };
}
export interface SkillSettings { auto: boolean; askAlways: Id[] }
export interface SkillDetail { skill: SkillInfo; bodies: { version: number; description: string; body: string }[] }

export type RepoKind = 'skills' | 'mcp' | 'plugin' | 'library';
export interface RepoContents {
  license: string; licenseFile?: string; kinds: RepoKind[];
  skills: string[]; mcp: string[]; godot: string[]; scripts: string[]; packages: string[];
}
export interface PackInfo {
  id: Id; name: string; url: string; commit: string; size: number; files: number;
  found: RepoContents;
  /** null: во всех проектах. */
  projects: Id[] | null;
  scriptsAllowed: boolean;
  updatedAt: number;
}
export interface RepoPreview { staged: Id; name: string; url: string; commit: string; license: string; size: number; files: number; found: RepoContents; skippedLinks: number }
export interface PackDiff { added: string[]; removed: string[]; changed: string[]; staleNotes: string[] }

export type Ecosystem = 'npm' | 'pypi' | 'crates' | 'godot' | 'github' | 'mcp';
export interface Candidate {
  source: Ecosystem; name: string; version?: string; description: string; url?: string; repo?: string;
  license?: string; updated?: string; downloads?: number; stars?: number; archived?: boolean; deprecated?: string;
  requires?: string; installScripts?: boolean;
  /** Нет поля: проверить не удалось, это не «уязвимостей нет». */
  vulnerabilities?: string[];
}
export interface Assessment extends Candidate { warnings: string[] }

export type Stack = 'npm' | 'python' | 'godot' | 'mcp';
export interface InstallTarget { stack: Stack; name: string; version?: string }
export interface InstallPlan {
  id: Id; stack: Stack; name: string; version: string; dir: string;
  downloads: string[]; changes: string[]; commands: string[]; hash: string;
  /** Непусто: выполнится код пакета, это отдельная строка в подтверждении. */
  scripts: string[];
  notes: string[];
  repo?: string;
}
export interface InstallRecord { id: Id; at: number; plan: InstallPlan }

export type PackEvent =
  | { type: 'changed'; what: 'skills' | 'packs' | 'installs' }
  | { type: 'install'; planId: Id; stage: 'asking' | 'installing' | 'collecting' | 'done' | 'refused' | 'failed'; message?: string };

export interface PackChannels {
  'skill:list': { input: undefined; output: { skills: SkillInfo[]; settings: SkillSettings } };
  'skill:get': { input: Id; output: SkillDetail };
  /** Правка человеком: сразу новая принятая версия. */
  'skill:save': { input: { id: Id; description: string; body: string }; output: SkillInfo };
  'skill:accept': { input: Id; output: SkillInfo };
  'skill:reject': { input: Id; output: SkillInfo };
  'skill:rollback': { input: { id: Id; version: number }; output: SkillInfo };
  'skill:state': { input: { id: Id; state: Skill['state'] }; output: SkillInfo };
  'skill:remove': { input: Id; output: void };
  'skill:settings': { input: SkillSettings; output: SkillSettings };

  'pack:list': { input: undefined; output: PackInfo[] };
  /** Осмотр репозитория по адресу: ничего не добавляет. */
  'pack:preview': { input: string; output: RepoPreview };
  'pack:add': { input: Id; output: PackInfo };
  'pack:notes': { input: Id; output: { title: string; stale?: boolean; markdown: string }[] };
  'pack:checkUpdate': { input: Id; output: { preview: RepoPreview; diff: PackDiff } | null };
  'pack:applyUpdate': { input: { id: Id; staged: Id }; output: PackInfo };
  'pack:projects': { input: { id: Id; projects: Id[] | null }; output: PackInfo };
  'pack:scripts': { input: { id: Id; allow: boolean }; output: PackInfo };
  'pack:remove': { input: Id; output: void };

  'plugin:search': { input: { requestId: Id; query: string; sources?: Ecosystem[]; language?: string; godotVersion?: string }; output: { candidates: Candidate[]; failed: string[] } };
  'plugin:cancel': { input: Id; output: void };
  'plugin:compare': { input: Candidate[]; output: Assessment[] };
  /** План ничего не меняет в проекте. */
  'install:plan': { input: { projectId: Id; target: InstallTarget }; output: InstallPlan };
  /** Покажет диалог; false: человек отказался. Ход приходит событиями install. */
  'install:run': { input: Id; output: boolean };
  /** Отменяет ещё не запущенный план. Начатую установку отменяет откат. */
  'install:cancel': { input: Id; output: void };
  'install:history': { input: Id; output: InstallRecord[] };
  'install:rollback': { input: Id; output: void };
}

export const PACK_EVENT = 'pack:event';
