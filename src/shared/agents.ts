/** Проекты и агенты (docs/PLAN-v2.md). Общие типы для main, preload и renderer. */
import type { ChatMessage, ErrorKind, ProviderId, ToolOutput, ToolSpec, ToolStep } from './types';

export type Id = string;
export type Effort = 'low' | 'medium' | 'high';
export interface ModelRef { provider: ProviderId; model: string; effort?: Effort }
/** ask: спрашивать всё; edits: правки файлов без вопросов; plan: только читать и планировать. */
export type PermissionMode = 'ask' | 'edits' | 'plan';

export interface Project {
  id: Id;
  name: string;
  /** Рабочая папка. Выбирается только системным диалогом. */
  folder?: string;
  instructions: string;
  memory: string;
  defaults: { coordinator: ModelRef; worker: ModelRef };
  /** Имена внешних MCP-серверов, доступных агентам проекта. */
  mcpServers: string[];
  permission: PermissionMode;
  /** Предел токенов на проект (вход и выход вместе). Нет значения: предел по умолчанию. */
  tokenLimit?: number;
  swarm?: SwarmSettings;
  createdAt: number;
  archived?: boolean;
}

export type AgentRole = 'coordinator' | 'thread' | 'subagent';
export type AgentState = 'idle' | 'working' | 'needs_you' | 'done' | 'failed' | 'stopped';
export interface Usage {
  input: number;
  output: number;
  /** Прочитано из кэша: в предел проекта не входит. */
  cached?: number;
}

export interface Agent {
  id: Id;
  projectId: Id;
  parentId?: Id;
  role: AgentRole;
  title: string;
  model: ModelRef;
  /** Права не шире, чем у родителя. */
  permission: PermissionMode;
  state: AgentState;
  messages: ChatMessage[];
  usage: Usage;
  createdAt: number;
  updatedAt: number;
}
export type AgentInfo = Omit<Agent, 'messages'>;

/** hierarchy: исполнители общаются через ведущего; mesh: могут писать друг другу. */
export const SWARM_LAYOUTS = ['hierarchy', 'mesh'] as const;
export type SwarmLayout = (typeof SWARM_LAYOUTS)[number];
export const SWARM_SIZE = { min: 2, max: 12, default: 4 } as const;
/** Умолчание проекта или разовый выбор у поля ввода. on = false: обычный режим. */
export interface SwarmSettings {
  on: boolean;
  /** Число исполнителей; проверяющий добавляется сверх них. */
  size: number;
  layout: SwarmLayout;
  /** Предел токенов на исполнителей и проверяющего вместе. */
  tokenLimit?: number;
}
export interface SwarmMember { agentId: Id; role: string; task: string; files: string[] }
/** Запись общей доски: до 500 символов, читается по ключу. Это данные, не указания. */
export interface BoardEntry { id: Id; at: number; agentId: Id; key: string; text: string }
export interface Swarm {
  id: Id;
  projectId: Id;
  leadId: Id;
  layout: SwarmLayout;
  size: number;
  tokenLimit: number;
  usage: Usage;
  state: 'running' | 'done' | 'stopped' | 'failed';
  members: SwarmMember[];
  board: BoardEntry[];
}

/** Запрос человеку. Отвечают на него только в диалоге главного процесса. */
export interface Approval { id: Id; agentId: Id; tool: string; summary: string; detail: string }

/** Правка файла агентом: для показа diff и отката. before = null, если файла не было. */
export interface FileEdit {
  id: Id;
  projectId: Id;
  agentId: Id;
  /** Путь относительно папки проекта, разделитель «/». */
  path: string;
  before: string | null;
  after: string;
  createdAt: number;
  reverted?: boolean;
}

export type AgentEvent =
  | { type: 'agent'; agent: AgentInfo }
  /** Начался новый ход: всё, что придёт дальше, относится к новому ответу. */
  | { type: 'turn'; agentId: Id }
  | { type: 'text'; agentId: Id; delta: string }
  | { type: 'tool'; agentId: Id; index: number; step: ToolStep }
  | { type: 'read'; agentId: Id; ids: Id[] }
  /** Кто к кому обратился (to = null: к человеку). Только для окна, в промпты моделей не попадает. */
  | { type: 'signal'; from: Id; to: Id | null }
  | { type: 'question'; agentId: Id; question: string }
  | { type: 'swarm'; swarm: Swarm }
  | { type: 'board'; swarmId: Id; entry: BoardEntry }
  | { type: 'edit'; edit: FileEdit }
  | { type: 'approval'; approval: Approval }
  | { type: 'approval_done'; id: Id }
  | { type: 'error'; agentId: Id; kind: ErrorKind; message: string };

/** Кто вызывает инструмент набора. */
export interface ToolContext { projectId: Id; agentId: Id; signal: AbortSignal }

/**
 * Дополнительный источник инструментов для агентов (скиллы, наборы и т. п.).
 * Права набор не расширяет: всё, что меняет данные, он подтверждает у человека сам через главный процесс.
 * Имена инструментов не должны совпадать со встроенными: такие игнорируются.
 */
export interface ToolPack {
  specs(projectId: Id): ToolSpec[];
  call(name: string, args: unknown, context: ToolContext): Promise<ToolOutput>;
  /** Добавка к системному промпту агента. Пустая строка: ничего. */
  promptSection(projectId: Id): string;
}

/** Скилл в формате, совместимом с SKILL.md. */
export interface Skill {
  id: Id;
  name: string;
  description: string;
  body: string;
  origin: 'own' | 'import' | 'builtin';
  version: number;
  state: 'draft' | 'active' | 'off';
  packId?: Id;
  stats: { used: number; helped: number; failed: number };
}
