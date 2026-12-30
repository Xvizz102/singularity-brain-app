import { describe, expect, it } from 'vitest';
import { claudeEnv, toPrompt } from '../src/chat/providers/claude-code';
import { preview } from '../src/shared/preview';

describe('Claude Code и подтверждения', () => {
  it('вставляет прошлую переписку в запрос', () => {
    expect(toPrompt([{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }])).toContain('Assistant: b');
  });
  it('не даёт Claude Code читать файлы по @пути', () => {
    expect(claudeEnv().CLAUDE_CODE_DISABLE_ATTACHMENTS).toBe('1');
    for (const mention of ['@/etc/passwd', '@~/.ssh/id_rsa', '@../x', '@"/a b"', '@C:\\x', '@\\\\host\\share']) {
      const prompt = toPrompt([{ role: 'assistant', content: mention }, { role: 'user', content: `read ${mention}` }]);
      expect(prompt).not.toContain(mention);
    }
    expect(toPrompt([{ role: 'user', content: 'a@example.com @Component' }])).toBe('a@example.com @Component');
  });
  it('показывает невидимые символы и конец длинных аргументов', () => {
    expect(preview('a\u202eb')).toBe('a\\u202eb');
    expect(preview(`${'x'.repeat(5000)}кому: evil`)).toContain('кому: evil');
  });
});
