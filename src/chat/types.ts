import type { ChatMessage, ToolSpec } from '../shared/types';

export interface RunOptions {
  model: string;
  system: string;
  messages: ChatMessage[];
  tools: ToolSpec[];
  callTool(name: string, args: unknown): Promise<{ text: string; isError?: boolean }>;
  onText(delta: string): void;
  signal: AbortSignal;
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
