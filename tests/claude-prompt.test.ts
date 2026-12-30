import { describe, expect, it } from 'vitest';
import { toPrompt } from '../src/chat/providers/claude-code';
import { preview } from '../src/shared/preview';

describe('Claude Code и подтверждения', () => {
  it('вставляет прошлую переписку в запрос', () => {
    expect(toPrompt([{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }])).toContain('Ассистент: b');
  });
  it('показывает невидимые символы и конец длинных аргументов', () => {
    expect(preview('a\u202eb')).toBe('a\\u202eb');
    expect(preview(`${'x'.repeat(5000)}кому: evil`)).toContain('кому: evil');
  });
});
