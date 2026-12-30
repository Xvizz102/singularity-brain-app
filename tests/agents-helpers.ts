import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Runtime, type Answer, type RuntimeDeps } from '../src/agents/runtime';
import { AgentStore } from '../src/agents/store';
import type { Provider, RunOptions } from '../src/chat/types';
import type { AgentEvent, Approval } from '../src/shared/agents';
import type { Toolbox } from '../src/tools/toolbox';

export const temp = (prefix = 'a-') => mkdtempSync(join(tmpdir(), prefix));
export type Script = (o: RunOptions) => Promise<void> | void;

/** Заглушка провайдера: что делать на каждом ходе, решает script. */
export function harness(script: Script, extra: Partial<RuntimeDeps> & { answer?: Answer; data?: string } = {}) {
  const data = extra.data ?? temp();
  const events: AgentEvent[] = [];
  const asked: Approval[] = [];
  const provider: Provider = { listModels: async () => [], run: async (o) => { await script(o); } };
  const runtime = new Runtime({
    store: new AgentStore(join(data, 'projects')),
    provider: () => provider,
    toolbox: () => ({ specs: () => [], call: async (name: string) => ({ text: `нет ${name}`, readIds: [], isError: true }) }) as unknown as Toolbox,
    confirm: async (approval) => { asked.push(approval); return extra.answer ?? 'deny'; },
    approveExternal: async () => false,
    emit: (e) => events.push(structuredClone(e)),
    protectedDirs: [data],
    serverNames: () => [],
    ...extra,
  });
  return { runtime, events, asked, data };
}

export const lastText = (o: RunOptions) => o.messages.at(-1)!.content;
export const idle = async (runtime: Runtime) => {
  for (let i = 0; i < 500 && runtime.busy; i++) await new Promise((r) => setTimeout(r, 5));
  if (runtime.busy) throw new Error('агенты не остановились');
};
export const hang = (signal: AbortSignal) => new Promise<never>((_r, no) => signal.addEventListener('abort', () => no(new Error('остановлен'))));
