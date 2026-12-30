/** Описания инструментов агентов. Выполняет их runtime.ts. */
import { z } from 'zod';
import type { AgentRole, PermissionMode } from '../shared/agents';
import type { ToolSpec } from '../shared/types';
import { toInputSchema } from '../tools/knowledge';

const modelRef = z.object({
  provider: z.enum(['claude-code', 'anthropic', 'openai', 'gemini', 'openrouter', 'ollama']),
  model: z.string().min(1).max(200),
  effort: z.enum(['low', 'medium', 'high']).optional(),
});
const spawn = z.object({
  title: z.string().min(1).max(80).describe('Короткое название работы'),
  task: z.string().min(1).max(20_000).describe('Задача целиком: что сделать, где, что вернуть. Твоей переписки он не видит'),
  model: modelRef.optional().describe('По умолчанию модель исполнителя из проекта'),
  permission: z.enum(['ask', 'edits', 'plan']).optional().describe('Не шире твоих прав'),
});
const target = z.object({ id: z.string() });
const path = z.string().max(1000).describe('Путь относительно папки проекта');

export const agentSchemas = {
  spawn_thread: spawn,
  spawn_agent: spawn,
  message_agent: z.object({ id: z.string(), text: z.string().min(1).max(20_000) }),
  list_agents: z.object({}),
  stop_agent: target,
  ask_user: z.object({ question: z.string().min(1).max(4000) }),
  update_memory: z.object({ memory: z.string().max(20_000).describe('Новая память проекта целиком') }),
  list_files: z.object({ path: path.optional() }),
  search_files: z.object({ query: z.string().min(1).max(500).describe('Подстрока без учёта регистра'), path: path.optional() }),
  read_file: z.object({ path, from: z.number().int().min(1).optional(), lines: z.number().int().min(1).max(2000).optional() }),
  write_file: z.object({ path, content: z.string().max(1_000_000) }),
  edit_file: z.object({ path, old: z.string().min(1).describe('Фрагмент, который встречается ровно один раз'), new: z.string() }),
  run_command: z.object({ command: z.string().min(1).max(3000), timeout_seconds: z.number().int().min(1).max(600).optional() }),
  fetch_page: z.object({ url: z.string().max(2000) }),
};
export type AgentTool = keyof typeof agentSchemas;

const DESCRIPTIONS: Record<AgentTool, string> = {
  spawn_thread: 'Создаёт тред под отдельную работу. Возвращается сразу; итог придёт тебе новым сообщением, поэтому после запуска заверши ход.',
  spawn_agent: 'Создаёт субагента с отдельным контекстом. Возвращается сразу; итог придёт тебе новым сообщением, поэтому после запуска заверши ход.',
  message_agent: 'Пишет агенту из твоего дерева.',
  list_agents: 'Агенты твоего дерева и их состояния.',
  stop_agent: 'Останавливает агента из твоего дерева вместе с его субагентами.',
  ask_user: 'Задаёт вопрос человеку. После этого заверши ход: ответ придёт новым сообщением.',
  update_memory: 'Заменяет память проекта: факты, нужные следующим агентам.',
  list_files: 'Файлы папки проекта.',
  search_files: 'Ищет подстроку в файлах проекта.',
  read_file: 'Читает файл проекта.',
  write_file: 'Создаёт или заменяет файл проекта. Человек видит diff и может откатить.',
  edit_file: 'Точечная правка файла проекта.',
  run_command: 'Выполняет команду в папке проекта. Каждый раз спрашивает человека.',
  fetch_page: 'Читает страницу из интернета. Внутренние адреса закрыты.',
};

const FILE_TOOLS: AgentTool[] = ['list_files', 'search_files', 'read_file', 'write_file', 'edit_file', 'run_command'];
const CHANGING: AgentTool[] = ['write_file', 'edit_file', 'run_command'];

export interface ToolScope { role: AgentRole; permission: PermissionMode; folder: boolean; canSpawn: boolean }

export function allowedTools({ role, permission, folder, canSpawn }: ToolScope): AgentTool[] {
  return (Object.keys(agentSchemas) as AgentTool[]).filter((name) => {
    if (name === 'spawn_thread') return role === 'coordinator' && canSpawn;
    if (name === 'spawn_agent') return role !== 'coordinator' && canSpawn;
    if (!folder && FILE_TOOLS.includes(name)) return false;
    return !(permission === 'plan' && CHANGING.includes(name));
  });
}

export const agentToolSpecs = (names: AgentTool[]): ToolSpec[] =>
  names.map((name) => ({ name, description: DESCRIPTIONS[name], inputSchema: toInputSchema(agentSchemas[name]) }));
