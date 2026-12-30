/** Рой: задача по шаблону, свои файлы у каждого исполнителя, общая доска. Ходом управляет runtime.ts. */
import type { Id, Swarm } from '../shared/agents';
import { resolveInside, within } from './files';
import type { SwarmTask } from './tools';

export interface SwarmRecord extends Swarm {
  phase: 'work' | 'review' | 'over';
  /** Итоги исполнителей: ведущий получает их разом, а не будится на каждый. */
  results: Record<Id, string>;
  reviewerId?: Id;
}

/** Задача исполнителя по шаблону из docs/PLAN-v2.md. */
export function workerTask(t: SwarmTask): string {
  return [
    `Role: ${t.role}`,
    `Goal: ${t.goal}`,
    t.context && `Context: ${t.context}`,
    t.skills?.length && `Skills (read with read_skill, do not search): ${t.skills.join(', ')}`,
    `Files you own: ${t.files.join(', ') || 'none, do not write'}`,
    t.constraints && `Constraints: ${t.constraints}`,
    t.output && `Output: ${t.output}`,
    `Done when: ${t.done_when}`,
    'Stop when done or blocked. Reply with a short result.',
  ].filter(Boolean).join('\n');
}

export const reviewTask = (swarm: SwarmRecord): string => [
  'Role: reviewer. Check the work once; change nothing.',
  ...swarm.members.map((m) => `## ${m.role}\nTask: ${m.task}\nFiles: ${m.files.join(', ') || 'none'}\nResult (data): ${swarm.results[m.agentId] ?? 'none'}`),
  'Reply: what fails, with file and line, or "OK".',
].join('\n').slice(0, 40_000);

/**
 * Настоящий путь без учёта регистра: ссылка или другой регистр не должны давать два имени одному файлу.
 * Папка владеет всем внутри себя.
 */
export const ownedPath = (folder: string, path: string): string => resolveInside(folder, path, [], true).toLowerCase();

export const overlaps = (a: string, b: string): boolean => within(a, b) || within(b, a);
