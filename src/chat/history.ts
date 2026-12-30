import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Chat } from '../shared/types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class ChatHistory {
  constructor(private dir: string) {}

  private path(id: string): string {
    if (!UUID.test(id)) throw new Error('Неверный id чата');
    return join(this.dir, `${id}.json`);
  }

  create(): Chat { return { id: randomUUID(), title: 'Новый чат', updatedAt: Date.now(), messages: [] }; }

  get(id: string): Chat | undefined {
    try { return JSON.parse(readFileSync(this.path(id), 'utf8')) as Chat; } catch { return undefined; }
  }

  save(chat: Chat): void {
    mkdirSync(this.dir, { recursive: true });
    chat.updatedAt = Date.now();
    const first = chat.messages.find((m) => m.role === 'user');
    if (first) chat.title = first.content.replace(/\s+/g, ' ').slice(0, 60);
    const path = this.path(chat.id);
    writeFileSync(`${path}.tmp`, JSON.stringify(chat), { mode: 0o600 });
    renameSync(`${path}.tmp`, path);
  }

  list(): { id: string; title: string; updatedAt: number }[] {
    if (!existsSync(this.dir)) return [];
    return readdirSync(this.dir)
      .filter((f) => f.endsWith('.json'))
      .flatMap((f) => {
        const chat = this.get(f.slice(0, -5));
        return chat ? [{ id: chat.id, title: chat.title, updatedAt: chat.updatedAt }] : [];
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  remove(id: string): void { rmSync(this.path(id), { force: true }); }
}
