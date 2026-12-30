/** Узел дерева скиллов: скилл целиком или его раздел (id вида «ветка/имя#раздел»). */
export type NoteKind = 'skill' | 'section';

/** category это ветка дерева. body на английском. */
export interface Note {
  id: string; title: string; category: string; kind: NoteKind;
  tags: string[]; links: string[]; sources: string[]; body: string;
}

/** Контракт между базой и сценой (docs/PLAN.md). */
export interface Graph {
  center: { id: string; title: string };
  categories: { id: string; title: string; color: string; count: number }[];
  nodes: { id: string; title: string; category: string; kind: NoteKind }[];
  edges: { from: string; to: string }[];
}

export type ProviderId = 'claude-code' | 'anthropic' | 'openai' | 'gemini' | 'openrouter' | 'ollama';
export type KeyedProvider = 'anthropic' | 'openai' | 'gemini' | 'openrouter';

/** Один вызов инструмента: что модель искала или читала и чем это кончилось. */
export interface ToolStep {
  name: string; detail: string; state: 'run' | 'ok' | 'fail'; ids: string[];
  /** Вывод run_command, обрезанный главным процессом, и код выхода. */
  output?: string; exitCode?: number;
}
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  steps?: ToolStep[];
  /** id агента, написавшего сообщение. Нет поля: писал человек. */
  from?: string;
}
export interface Chat { id: string; title: string; updatedAt: number; messages: ChatMessage[] }

export interface McpServerConfig {
  name: string;
  transport: 'stdio' | 'http';
  command?: string;
  args?: string[];
  url?: string;
  /** Инструменты, которые человек разрешил вызывать без подтверждения. */
  allowed: string[];
}

export interface AppConfig {
  allowExternalScripts: boolean;
  mcpServers: McpServerConfig[];
  /** Автоматически проверять и ставить обновления. По умолчанию включено. */
  autoUpdate?: boolean;
  /** Папка базы, выбранная человеком. Пусто: встроенная. */
  knowledgeDir?: string;
}

export interface ToolSpec {
  name: string; description: string; inputSchema: Record<string, unknown>;
  /** Результат это картинка: моделям без зрения инструмент не показывается. */
  needsVision?: boolean;
}
/** data: base64. В историю агента картинки не сохраняются. */
export interface ToolImage { mime: string; data: string }
export interface ToolOutput { text: string; readIds: string[]; isError?: boolean; exitCode?: number; images?: ToolImage[] }

/** По виду ошибки интерфейс решает, какую кнопку предложить. */
export type ErrorKind = 'no-key' | 'bad-key' | 'no-claude' | 'claude-login' | 'no-ollama' | 'limit' | 'network' | 'other'
  /** Пределы приложения: проекта, роя и слишком долгая работа без человека. */
  | 'project-limit' | 'swarm-limit' | 'paused';

export type ChatEvent =
  | { chatId: string; type: 'text'; delta: string }
  | { chatId: string; type: 'tool'; index: number; step: ToolStep }
  | { chatId: string; type: 'read'; ids: string[] }
  | { chatId: string; type: 'done'; chat: Chat }
  | { chatId: string; type: 'error'; kind: ErrorKind; message: string; chat: Chat };

export type UpdateStatus = 'idle' | 'checking' | 'downloading' | 'ready' | 'available' | 'current' | 'error' | 'disabled';

export interface UpdateState {
  version: string;
  auto: boolean;
  status: UpdateStatus;
  newVersion?: string;
  percent?: number;
  message?: string;
  /** Страница релиза: там, где приложение само не обновляется. */
  url?: string;
  /** Идёт ответ модели: перезапуск запрещён. */
  busy: boolean;
}
