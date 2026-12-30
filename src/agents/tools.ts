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
const skills = z.array(z.string().max(100)).max(5).optional().describe('Skill ids (with sections) the agent must follow');
const spawn = z.object({
  title: z.string().min(1).max(80),
  task: z.string().min(1).max(20_000).describe('Full task: goal, files, expected result. The agent sees nothing else'),
  skills,
  model: modelRef.optional(),
  permission: z.enum(['ask', 'edits', 'plan']).optional().describe('At most yours'),
});
const target = z.object({ id: z.string() });
const path = z.string().max(1000).describe('Relative to the project folder');
const swarmTask = z.object({
  role: z.string().min(1).max(40),
  goal: z.string().min(1).max(2000),
  context: z.string().max(4000).optional(),
  skills,
  files: z.array(z.string().max(500)).max(50).describe('Files or folders/ only this worker may write'),
  constraints: z.string().max(2000).optional(),
  output: z.string().max(1000).optional(),
  done_when: z.string().min(1).max(1000),
});
export type SwarmTask = z.infer<typeof swarmTask>;

export const agentSchemas = {
  spawn_thread: spawn,
  spawn_agent: spawn,
  swarm_start: z.object({ tasks: z.array(swarmTask).min(2).max(12) }),
  board_post: z.object({ key: z.string().min(1).max(60), text: z.string().min(1).max(500) }),
  board_read: z.object({ key: z.string().max(60).optional().describe('Omit to list keys') }),
  message_agent: z.object({ id: z.string(), text: z.string().min(1).max(20_000) }),
  list_agents: z.object({}),
  stop_agent: target,
  ask_user: z.object({ question: z.string().min(1).max(4000) }),
  update_memory: z.object({ memory: z.string().max(20_000).describe('Replaces the whole memory') }),
  list_files: z.object({ path: path.optional() }),
  search_files: z.object({ query: z.string().min(1).max(500).describe('Substring, case-insensitive'), path: path.optional() }),
  read_file: z.object({ path, from: z.number().int().min(1).optional(), lines: z.number().int().min(1).max(2000).optional() }),
  write_file: z.object({ path, content: z.string().max(1_000_000) }),
  edit_file: z.object({ path, old: z.string().min(1).describe('Must occur exactly once'), new: z.string() }),
  run_command: z.object({ command: z.string().min(1).max(3000), timeout_seconds: z.number().int().min(1).max(600).optional() }),
  fetch_page: z.object({ url: z.string().max(2000) }),
};
export type AgentTool = keyof typeof agentSchemas;

const DESCRIPTIONS: Record<AgentTool, string> = {
  spawn_thread: 'Start a thread. Returns at once; its result arrives as a message, so end your turn.',
  spawn_agent: 'Start a subagent with its own context. Returns at once; its result arrives as a message, so end your turn.',
  swarm_start: 'Run parallel workers plus one reviewer after the human agrees. Their results arrive as one message.',
  board_post: 'Post a short note to the swarm board.',
  board_read: 'Read swarm board entries by key.',
  message_agent: 'Send a message to an agent.',
  list_agents: 'Agents you can reach and their state.',
  stop_agent: 'Stop an agent of yours and its subagents.',
  ask_user: 'Ask the human, then end your turn.',
  update_memory: 'Save project memory for later agents.',
  list_files: 'List project files.',
  search_files: 'Search text in project files.',
  read_file: 'Read a project file.',
  write_file: 'Create or replace a file.',
  edit_file: 'Replace one fragment in a file.',
  run_command: 'Run a shell command in the project folder; the human approves it.',
  fetch_page: 'Fetch a web page.',
};

const FILE_TOOLS: AgentTool[] = ['list_files', 'search_files', 'read_file', 'write_file', 'edit_file', 'run_command'];
const CHANGING: AgentTool[] = ['write_file', 'edit_file', 'run_command'];

export interface ToolScope {
  role: AgentRole;
  permission: PermissionMode;
  folder: boolean;
  canSpawn: boolean;
  /** Ведущий в режиме роя может запустить рой. */
  swarmLead?: boolean;
  /** Участник роя: доска и сообщения по раскладке. */
  member?: 'worker' | 'reviewer';
  mesh?: boolean;
  /** Ведущий идущего роя: ему тоже нужна доска. */
  leading?: boolean;
}

export function allowedTools({ role, permission, folder, canSpawn, swarmLead, member, leading }: ToolScope): AgentTool[] {
  return (Object.keys(agentSchemas) as AgentTool[]).filter((name) => {
    // Участники роя не плодят агентов, не запускают команды (те обошли бы деление файлов) и не трогают память.
    if (member && ['spawn_thread', 'spawn_agent', 'swarm_start', 'stop_agent', 'update_memory', 'run_command'].includes(name)) return false;
    if (member === 'reviewer' && ['message_agent', 'list_agents', 'board_post'].includes(name)) return false;
    if (name === 'board_post' || name === 'board_read') return Boolean(member || leading);
    if (name === 'swarm_start') return Boolean(swarmLead) && canSpawn;
    if (name === 'spawn_thread') return role === 'coordinator' && canSpawn;
    if (name === 'spawn_agent') return role !== 'coordinator' && canSpawn;
    if (!folder && FILE_TOOLS.includes(name)) return false;
    return !(permission === 'plan' && CHANGING.includes(name));
  });
}

/** Пределы длины и прочее проверяет zod при вызове, модели эти строки только стоят токенов. */
const NOISE = new Set(['maxLength', 'minLength', 'maxItems', 'minItems', 'maximum', 'minimum', 'additionalProperties']);
const lean = (schema: unknown): unknown => {
  if (Array.isArray(schema)) return schema.map(lean);
  if (!schema || typeof schema !== 'object') return schema;
  return Object.fromEntries(Object.entries(schema).flatMap(([key, value]) =>
    // Внутри properties ключи это имена полей, их не выбрасываем.
    NOISE.has(key) ? [] : [[key, key === 'properties' ? Object.fromEntries(Object.entries(value as object).map(([n, v]) => [n, lean(v)])) : lean(value)]]));
};

export const agentToolSpecs = (names: AgentTool[]): ToolSpec[] =>
  names.map((name) => ({ name, description: DESCRIPTIONS[name], inputSchema: lean(toInputSchema(agentSchemas[name])) as Record<string, unknown> }));
