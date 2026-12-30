/**
 * IPC-каналы проектов и агентов. Все вызовы идут из renderer в main (ipcRenderer.invoke),
 * main проверяет отправителя и разбирает вход схемой. События идут обратно по AGENT_EVENT.
 *
 * Канала «ответить на подтверждение» нет намеренно: подтверждения показывает и принимает
 * только главный процесс, страница видит их лишь как события.
 */
import type { Agent, AgentInfo, Approval, FileEdit, Id, ModelRef, PermissionMode, Project, Swarm, SwarmSettings } from './agents';

/** Что страница может менять в проекте. Папка меняется только через project:chooseFolder. */
export interface ProjectPatch {
  name?: string;
  instructions?: string;
  memory?: string;
  defaults?: Project['defaults'];
  mcpServers?: string[];
  /** Расширение прав главный процесс подтверждает у человека. */
  permission?: PermissionMode;
  tokenLimit?: number;
  swarm?: SwarmSettings;
  archived?: boolean;
}

export interface AgentChannels {
  'project:list': { input: undefined; output: Project[] };
  'project:create': { input: { name: string }; output: Project };
  'project:update': { input: { id: Id; patch: ProjectPatch }; output: Project };
  'project:delete': { input: Id; output: void };
  /** clear = true: отвязать папку. null: человек закрыл диалог. */
  'project:chooseFolder': { input: { id: Id; clear?: boolean }; output: Project | null };

  /** Агенты проекта без сообщений; координатор есть всегда. Без id: агенты всех проектов. */
  'agent:list': { input: Id | undefined; output: AgentInfo[] };
  'agent:open': { input: Id; output: Agent | null };
  /** Новый тред, созданный человеком. */
  'agent:newThread': { input: { projectId: Id; title: string }; output: AgentInfo };
  /** Написать любому агенту. Ответ приходит событиями, вызов завершается сразу после постановки в очередь. */
  'agent:send': { input: { agentId: Id; text: string; swarm?: SwarmSettings }; output: void };
  'agent:setModel': { input: { agentId: Id; model: ModelRef }; output: AgentInfo };
  /** Продолжить остановленного или упавшего. */
  'agent:resume': { input: Id; output: void };
  /** Останавливает агента и всё дерево под ним. */
  'agent:stop': { input: Id; output: void };
  'agent:stopAll': { input: Id | undefined; output: void };
  'agent:delete': { input: Id; output: void };

  /** Кто сейчас ждёт системного окна: нужно после перезагрузки страницы. */
  'approval:list': { input: undefined; output: Approval[] };

  'swarm:list': { input: Id; output: Swarm[] };
  /** Останавливает исполнителей и проверяющего, освобождает их файлы. */
  'swarm:stop': { input: Id; output: void };

  'edit:list': { input: Id; output: FileEdit[] };
  'edit:revert': { input: { projectId: Id; editId: Id }; output: FileEdit };
}

/** Канал событий main → renderer, несёт AgentEvent. */
export const AGENT_EVENT = 'agent:event';
