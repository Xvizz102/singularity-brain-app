import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ChatHistory } from '../src/chat/history';
import { ChatService } from '../src/chat/session';
import { claudeCodeProvider, toPrompt } from '../src/chat/providers/claude-code';
import type { Provider } from '../src/chat/types';
import type { ChatEvent } from '../src/shared/types';
import type { Toolbox } from '../src/tools/toolbox';
import { preview } from '../src/shared/preview';

const dir = () => mkdtempSync(join(tmpdir(), 'c-'));
const toolbox = () => ({ specs: () => [], call: async () => ({ text: '', readIds: [] }) }) as unknown as Toolbox;

describe('чат', () => {
  it('сохраняет ответ на диск и умеет остановку', async () => {
    const history = new ChatHistory(dir());
    const events: ChatEvent[] = [];
    const slow: Provider = {
      listModels: async () => [],
      run: (o) => new Promise((_resolve, reject) => {
        o.onText('нача');
        o.signal.addEventListener('abort', () => reject(new Error('aborted')));
      }),
    };
    const chats = new ChatService(history, () => slow, toolbox, (e) => events.push(e));
    const { id } = history.create();
    const sending = chats.send({ chatId: id, text: 'вопрос', provider: 'ollama', model: 'm' });
    chats.stop(id);
    await sending;
    expect(events.at(-1)?.type).toBe('done');
    expect(history.get(id)?.messages.map((m) => m.content)).toEqual(['вопрос', 'нача']);
    expect(history.list()[0].title).toBe('вопрос');
    expect(() => history.remove('../x')).toThrow();
  });

  it('вставляет прошлую переписку в запрос Claude Code', () => {
    expect(toPrompt([{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }])).toContain('Ассистент: b');
    expect(typeof claudeCodeProvider().run).toBe('function');
  });
});

describe('текст подтверждения', () => {
  it('показывает невидимые символы и конец длинных аргументов', () => {
    expect(preview('a\u202eb')).toBe('a\\u202eb');
    expect(preview(`${'x'.repeat(5000)}кому: evil`)).toContain('кому: evil');
  });
});
