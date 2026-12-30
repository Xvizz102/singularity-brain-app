import type { Effort, Usage } from '../shared/agents';
import type { ChatMessage, ToolImage, ToolSpec } from '../shared/types';

export interface RunOptions {
  model: string;
  system: string;
  messages: ChatMessage[];
  tools: ToolSpec[];
  callTool(name: string, args: unknown): Promise<{ text: string; isError?: boolean; images?: ToolImage[] }>;
  onText(delta: string): void;
  signal: AbortSignal;
  effort?: Effort;
  /** Сколько раз подряд модель может звать инструменты. */
  maxRounds?: number;
  onUsage?(usage: Usage): void;
}

export interface Provider {
  listModels(): Promise<string[]>;
  run(options: RunOptions): Promise<void>;
}

export const MAX_TOOL_ROUNDS = 12;
export const TOO_MANY_ROUNDS = 'Модель сделала слишком много вызовов подряд, ответ остановлен';

export const parseArgs = (json: string): unknown => {
  try { return JSON.parse(json || '{}'); } catch { return null; }
};
