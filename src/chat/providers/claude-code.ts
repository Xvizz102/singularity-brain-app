/**
 * Claude через установленный Claude Code. Запускается неизменённый бинарник пользователя
 * с его собственным входом: приложение не видит и не хранит учётные данные Claude.
 * Условия: https://code.claude.com/docs/en/legal-and-compliance
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { createInterface } from 'node:readline';
import { startLocalMcp } from '../../mcp/local-http';
import type { Provider, RunOptions } from '../types';

export function findClaude(env = process.env, platform = process.platform): string | undefined {
  if (env.SINGULARITY_CLAUDE_BIN) return env.SINGULARITY_CLAUDE_BIN;
  const dirs = [...(env.PATH ?? '').split(delimiter), join(homedir(), '.local', 'bin'), '/usr/local/bin', '/opt/homebrew/bin'];
  for (const dir of dirs.filter(Boolean)) {
    // На Windows .cmd не запускается без shell, поэтому ищем настоящий exe.
    const candidates = platform === 'win32'
      ? [join(dir, 'claude.exe'), join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe')]
      : [join(dir, 'claude')];
    const found = candidates.find((c) => existsSync(c));
    if (found) return found;
  }
  return undefined;
}

/**
 * Claude Code сам читает файлы, упомянутые в запросе как @путь, мимо наших прав и подтверждений.
 * А в запрос попадает текст модели и других агентов. Защиты две: переменная в claudeEnv и разрыв упоминания здесь.
 */
const defuse = (text: string): string => text.replace(/@(?=["'~.\/\\]|[A-Za-z]:)/g, '@\u2060');

const restore = (value: unknown): unknown => {
  if (typeof value === 'string') return value.replaceAll('@\u2060', '@');
  if (Array.isArray(value)) return value.map(restore);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, restore(v)]));
  return value;
};

/**
 * Обратный путь: модель копирует разорванное «@/…» из задачи в файлы и ответы, а это, например,
 * псевдоним импорта в TypeScript. Невидимый знак убирается из аргументов инструментов и из текста.
 */
export function undefuse(o: RunOptions): Pick<RunOptions, 'callTool' | 'onText'> {
  // Знак может приехать в следующем куске потока, отдельно от «@».
  let at = false;
  return {
    callTool: (name, args) => o.callTool(name, restore(args)),
    onText: (delta) => {
      let text = restore(delta) as string;
      if (at && text.startsWith('\u2060')) text = text.slice(1);
      if (!text) return;
      at = text.endsWith('@');
      o.onText(text);
    },
  };
}

export const claudeEnv = (): NodeJS.ProcessEnv => ({
  ...process.env,
  CLAUDE_CODE_DISABLE_ATTACHMENTS: '1',
  // Инструмент может ждать, пока человек ответит в диалоге.
  MCP_TOOL_TIMEOUT: '3600000',
});

/** Превращает историю в один запрос: сессии Claude Code на диске не сохраняются. */
export function toPrompt(messages: RunOptions['messages']): string {
  return defuse(history(messages));
}

function history(messages: RunOptions['messages']): string {
  const last = messages.at(-1)!.content;
  const earlier = messages.slice(0, -1);
  if (!earlier.length) return last;
  const history = earlier.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n\n');
  return `Conversation so far:\n${history.slice(-60_000)}\n\nNew message:\n${last}`;
}

export function claudeCodeProvider(): Provider {
  return {
    async listModels() {
      if (!findClaude()) throw new Error('Claude Code не найден. Установите его и войдите командой claude.');
      return ['default', 'fable', 'opus', 'sonnet', 'haiku'];
    },
    async run(options: RunOptions) {
      const o: RunOptions = { ...options, ...undefuse(options) };
      const bin = findClaude();
      if (!bin) throw new Error('Claude Code не найден. Установите его и войдите командой claude.');
      let toolError: Error | undefined;
      const mcp = await startLocalMcp({
        specs: () => o.tools,
        call: async (name, args) => {
          try {
            return { readIds: [], ...(await o.callTool(name, args)) };
          } catch (e) {
            toolError = e as Error;
            return { text: 'Инструмент не сработал', readIds: [], isError: true };
          }
        },
      });
      const dir = mkdtempSync(join(tmpdir(), 'singularity-cc-'));
      try {
        const configPath = join(dir, 'mcp.json');
        writeFileSync(
          configPath,
          JSON.stringify({ mcpServers: { singularity: { type: 'http', url: mcp.url, headers: { Authorization: `Bearer ${mcp.token}` } } } }),
          { mode: 0o600 },
        );
        // Инструкции и память проекта могут не поместиться в командную строку Windows.
        const systemPath = join(dir, 'system.txt');
        writeFileSync(systemPath, o.system, { mode: 0o600 });
        const args = [
          '-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
          '--tools', '', '--strict-mcp-config', '--mcp-config', configPath,
          '--allowedTools', 'mcp__singularity', '--no-session-persistence',
          '--append-system-prompt-file', systemPath,
          ...(o.effort ? ['--effort', o.effort] : []),
          ...(o.model && o.model !== 'default' ? ['--model', o.model] : []),
        ];
        await new Promise<void>((resolve, reject) => {
          const child = spawn(bin, args, { cwd: dir, stdio: ['pipe', 'pipe', 'pipe'], signal: o.signal, windowsHide: true,
            env: claudeEnv(),
          });
          let stderr = '';
          let failure: string | undefined;
          let finished = false;
          child.stderr.on('data', (d) => { stderr = (stderr + d).slice(-2000); });
          createInterface({ input: child.stdout }).on('line', (line) => {
            let event: any;
            try { event = JSON.parse(line); } catch { return; }
            if (event.type === 'stream_event' && event.event?.type === 'content_block_delta' && event.event.delta?.type === 'text_delta') {
              o.onText(event.event.delta.text);
            } else if (event.type === 'result') {
              finished = true;
              const u = event.usage;
              if (u) o.onUsage?.({ input: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), output: u.output_tokens ?? 0, cached: u.cache_read_input_tokens ?? 0 });
              if (event.is_error) failure = String(event.result ?? event.subtype);
            }
          });
          child.on('error', reject);
          child.on('close', (code) => {
            if (failure) reject(new Error(`Claude Code: ${failure.slice(0, 500)}`));
            else if (!finished) reject(new Error(`Claude Code завершился с кодом ${code}. ${stderr.trim().slice(-500)}`));
            else resolve();
          });
          child.stdin.on('error', () => {});
          child.stdin.end(toPrompt(o.messages));
        });
        if (toolError) throw toolError;
      } finally {
        mcp.close();
        rmSync(dir, { recursive: true, force: true });
      }
    },
  };
}
