/** Нынешний интерфейс видит треды проекта «Личное» как прежние чаты. */
import { randomUUID } from 'node:crypto';
import type { AgentEvent, Id } from '../shared/agents';
import type { Chat, ChatEvent, ProviderId } from '../shared/types';
import type { Runtime } from './runtime';

export interface SendRequest { chatId: string; text: string; provider: ProviderId; model: string }

export class ChatBridge {
  private failures = new Map<Id, Extract<AgentEvent, { type: 'error' }>>();
  private sending = new Set<Id>();
  private background = new Set<Id>();

  constructor(private runtime: () => Runtime, private projectId: () => Id, private emit: (event: ChatEvent) => void) {}

  private mine(id: Id): boolean { return this.runtime().get(id)?.projectId === this.projectId(); }

  list(): { id: string; title: string; updatedAt: number }[] {
    return this.runtime().listAgents(this.projectId())
      .filter((a) => a.role === 'thread')
      .map(({ id, title, updatedAt }) => ({ id, title, updatedAt }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  create(): Chat { return { id: randomUUID(), title: 'Новый чат', updatedAt: Date.now(), messages: [] }; }

  open(id: Id): Chat | null {
    const a = this.mine(id) ? this.runtime().open(id) : null;
    return a ? { id: a.id, title: a.title, updatedAt: a.updatedAt, messages: a.messages } : null;
  }

  remove(id: Id): void { if (this.mine(id)) this.runtime().deleteAgent(id); }
  stop(id: Id): void { if (this.mine(id)) this.runtime().stop(id); }

  async send({ chatId, text, provider, model }: SendRequest): Promise<void> {
    const runtime = this.runtime();
    if (this.sending.has(chatId)) throw new Error('В этом чате уже идёт ответ');
    if (!runtime.get(chatId)) runtime.newThread(this.projectId(), text.replace(/\s+/g, ' ').slice(0, 60), chatId, { provider, model });
    else if (!this.mine(chatId)) throw new Error('Это не чат');
    else runtime.setModel(chatId, { ...runtime.get(chatId)!.model, provider, model });
    this.sending.add(chatId);
    this.failures.delete(chatId);
    try {
      await runtime.send(chatId, text);
    } finally {
      this.sending.delete(chatId);
    }
    this.finish(chatId);
  }

  private finish(chatId: Id): void {
    const chat = this.open(chatId);
    if (!chat) return;
    const failure = this.failures.get(chatId);
    this.failures.delete(chatId);
    if (failure) this.emit({ chatId, type: 'error', kind: failure.kind, message: failure.message, chat });
    else this.emit({ chatId, type: 'done', chat });
  }

  /** События агентов в прежнем формате. */
  on(e: AgentEvent): void {
    if (e.type === 'agent') {
      // Ход без запроса из интерфейса (пришли итоги субагентов): показываем, когда он закончен.
      const { id, state, role } = e.agent;
      if (role !== 'thread' || this.sending.has(id)) return;
      if (state === 'working') this.background.add(id);
      else if (state !== 'needs_you' && this.background.delete(id) && this.mine(id)) this.finish(id);
      return;
    }
    if (e.type === 'error') { this.failures.set(e.agentId, e); return; }
    if (e.type === 'read') this.emit({ chatId: e.agentId, type: 'read', ids: e.ids });
    else if (e.type === 'text') this.emit({ chatId: e.agentId, type: 'text', delta: e.delta });
    else if (e.type === 'tool') this.emit({ chatId: e.agentId, type: 'tool', index: e.index, step: e.step });
  }
}
