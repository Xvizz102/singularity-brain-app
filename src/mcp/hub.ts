import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { z } from 'zod';
import type { McpServerConfig, ToolSpec } from '../shared/types';
import type { ExternalTools } from '../tools/toolbox';

/** Секреты сервера: переменные окружения (stdio) или заголовки (http). */
export type McpSecrets = Record<string, string>;

const isSafeUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
  } catch {
    return false;
  }
};

export const serverConfigSchema = z
  .object({
    name: z.string().regex(/^[a-z][a-z0-9_]{0,30}$/, 'имя: латиница, цифры и _').refine((n) => n !== 'brain', 'имя brain занято'),
    transport: z.enum(['stdio', 'http']),
    command: z.string().min(1).optional(),
    args: z.array(z.string()).optional(),
    url: z.string().refine(isSafeUrl, 'нужен https (http только для localhost)').optional(),
    allowed: z.array(z.string()).default([]),
  })
  .refine((c) => (c.transport === 'stdio' ? !!c.command : !!c.url), 'для stdio нужна команда, для http нужен адрес');

export class McpHub implements ExternalTools {
  private servers = new Map<string, { config: McpServerConfig; client: Client; tools: ToolSpec[] }>();
  readonly errors = new Map<string, string>();

  async connect(config: McpServerConfig, secrets: McpSecrets = {}): Promise<void> {
    await this.disconnect(config.name);
    try {
      const parsed = serverConfigSchema.parse(config);
      const client = new Client({ name: 'singularity-brain', version: '0.1.0' });
      const transport =
        parsed.transport === 'stdio'
          ? new StdioClientTransport({ command: parsed.command!, args: parsed.args, env: { ...getDefaultEnvironment(), ...secrets }, stderr: 'ignore' })
          : new StreamableHTTPClientTransport(new URL(parsed.url!), { requestInit: { headers: secrets, redirect: 'error' } });
      await client.connect(transport, { timeout: 15_000 });
      const tools: ToolSpec[] = [];
      let cursor: string | undefined;
      do {
        const page = await client.listTools({ cursor }, { timeout: 15_000 });
        for (const t of page.tools) tools.push({ name: t.name, description: t.description ?? '', inputSchema: t.inputSchema });
        cursor = page.nextCursor;
      } while (cursor && tools.length < 500);
      this.servers.set(parsed.name, { config: parsed, client, tools });
    } catch (e) {
      this.errors.set(config.name, (e as Error).message);
    }
  }

  async disconnect(name: string): Promise<void> {
    this.errors.delete(name);
    const entry = this.servers.get(name);
    this.servers.delete(name);
    await entry?.client.close().catch(() => {});
  }

  async close(): Promise<void> {
    for (const name of [...this.servers.keys()]) await this.disconnect(name);
  }

  specs(): Record<string, ToolSpec[]> {
    return Object.fromEntries([...this.servers].map(([name, s]) => [name, s.tools]));
  }

  isAllowed(server: string, tool: string): boolean {
    return this.servers.get(server)?.config.allowed.includes(tool) ?? false;
  }

  allow(server: string, tool: string): void {
    const entry = this.servers.get(server);
    if (entry && !entry.config.allowed.includes(tool)) entry.config.allowed = [...entry.config.allowed, tool];
  }

  async call(server: string, tool: string, args: unknown, signal: AbortSignal) {
    const entry = this.servers.get(server);
    if (!entry) return { text: `Сервер «${server}» не подключён`, isError: true };
    const result = await entry.client.callTool({ name: tool, arguments: args as Record<string, unknown> }, undefined, { signal, timeout: 25_000 });
    const content = (result.content ?? []) as { type: string; text?: string }[];
    const text = result.structuredContent
      ? JSON.stringify(result.structuredContent)
      : content.map((c) => (c.type === 'text' ? c.text : `[${c.type}]`)).join('\n');
    return { text, isError: result.isError === true };
  }
}
