import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/sdk/client/stdio.js';
import { describe, expect, it } from 'vitest';
import { McpHub, serverConfigSchema } from '../src/mcp/hub';
import { startLocalMcp } from '../src/mcp/local-http';

const SERVER = join(import.meta.dirname, '../dist-mcp/server.mjs');
const FIXTURES = join(import.meta.dirname, 'fixtures/knowledge');

async function connect(home: string) {
  const client = new Client({ name: 'test', version: '1' });
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [SERVER, '--knowledge', FIXTURES], env: { ...getDefaultEnvironment(), SINGULARITY_HOME: home }, stderr: 'ignore',
  }));
  return client;
}
const names = async (c: Client) => (await c.listTools()).tools.map((t) => t.name);

describe('MCP-сервер', () => {
  it('по умолчанию отдаёт чтение и предложения на согласование', async () => {
    const client = await connect(mkdtempSync(join(tmpdir(), 'h-')));
    expect(await names(client)).toEqual(['search_knowledge', 'get_note', 'list_categories', 'get_checklist', 'propose_note']);
    const note = await client.callTool({ name: 'get_note', arguments: { id: 'spacing-scale' } });
    expect(JSON.stringify(note.content)).toContain('Шкала отступов');
    const denied = await client.callTool({ name: 'run_script', arguments: { code: 'return 1' } });
    expect(denied.isError).toBe(true);
    await client.close();
  });

  it('читает папку базы из общего конфига', async () => {
    const home = mkdtempSync(join(tmpdir(), 'h-'));
    writeFileSync(join(home, 'config.json'), JSON.stringify({ knowledgeDir: FIXTURES }));
    const client = new Client({ name: 'test', version: '1' });
    await client.connect(new StdioClientTransport({
      command: process.execPath, args: [SERVER], env: { ...getDefaultEnvironment(), SINGULARITY_HOME: home }, stderr: 'ignore',
    }));
    const note = await client.callTool({ name: 'get_note', arguments: { id: 'spacing-scale' } });
    expect(note.isError).toBeFalsy();
    await client.close();
  });

  it('запускает скрипты после включения в настройках', async () => {
    const home = mkdtempSync(join(tmpdir(), 'h-'));
    mkdirSync(home, { recursive: true });
    writeFileSync(join(home, 'config.json'), JSON.stringify({ allowExternalScripts: true, mcpServers: [] }));
    const client = await connect(home);
    expect(await names(client)).toContain('run_script');
    expect(await names(client)).not.toContain('save_script');
    const r = await client.callTool({ name: 'run_script', arguments: { name: 'brief', params: { task: 'отступы формы' } } });
    expect(JSON.stringify(r.content)).toContain('## Do');
    await client.close();
  });

  it('подключается как внешний сервер (stdio) через хаб', async () => {
    const hub = new McpHub();
    await hub.connect({ name: 'kb', transport: 'stdio', command: process.execPath, args: [SERVER, '--knowledge', FIXTURES], allowed: [] });
    expect(hub.specs().kb.map((s) => s.name)).toContain('get_note');
    expect(hub.isAllowed('kb', 'get_note')).toBe(false);
    await hub.close();
  });

  it('локальный HTTP не пускает без токена и из браузера', async () => {
    const mcp = await startLocalMcp({ specs: () => [], call: async () => ({ text: '', readIds: [] }) });
    expect((await fetch(mcp.url, { method: 'POST' })).status).toBe(403);
    expect((await fetch(mcp.url, { method: 'POST', headers: { authorization: `Bearer ${mcp.token}`, origin: 'https://evil.example' } })).status).toBe(403);
    mcp.close();
  });

  it('не принимает небезопасные настройки', () => {
    expect(serverConfigSchema.safeParse({ name: 'brain', transport: 'stdio', command: 'x' }).success).toBe(false);
    expect(serverConfigSchema.safeParse({ name: 'a', transport: 'http', url: 'http://example.com' }).success).toBe(false);
    expect(serverConfigSchema.safeParse({ name: 'a', transport: 'http', url: 'http://localhost:1/mcp' }).success).toBe(true);
  });
});
