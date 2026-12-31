import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { claudeEnv, toPrompt, undefuse } from '../src/chat/providers/claude-code';
import { preview } from '../src/shared/preview';
import { harness, temp } from './agents-helpers';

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
  it('разрыв не попадает ни в файлы, ни в ответ', async () => {
    const folder = temp('f-');
    const h = harness(async (o) => {
      // Как claudeCodeProvider: модель видит запрос после toPrompt и копирует из него.
      const prompt = toPrompt(o.messages);
      expect(prompt).toContain('@\u2060/lib/x');
      const line = `import x from '${/@\S*lib\/x/.exec(prompt)![0]}';`;
      const model = undefuse(o);
      await model.callTool('write_file', { path: 'a.ts', content: line });
      await model.callTool('edit_file', { path: 'a.ts', old: line, new: `${line}\n// ${line}` });
      for (const delta of ['из @', '\u2060', '/lib/x и @', '\u2060/y, a@', 'b']) model.onText(delta);
    });
    const project = h.runtime.createProject('П');
    h.runtime.updateProject(project.id, { folder, permission: 'edits' });
    const thread = h.runtime.newThread(project.id, 'т');
    await h.runtime.send(thread.id, "добавь import x from '@/lib/x'");
    expect(readFileSync(join(folder, 'a.ts'), 'utf8')).toBe("import x from '@/lib/x';\n// import x from '@/lib/x';");
    expect(h.runtime.get(thread.id)!.messages.at(-1)!.content).toBe('из @/lib/x и @/y, a@b');
  });
  it('показывает невидимые символы и конец длинных аргументов', () => {
    expect(preview('a\u202eb')).toBe('a\\u202eb');
    expect(preview(`${'x'.repeat(5000)}кому: evil`)).toContain('кому: evil');
  });
});
