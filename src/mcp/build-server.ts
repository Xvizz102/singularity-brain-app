import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import type { ToolOutput, ToolSpec } from '../shared/types';

export interface ToolProvider {
  specs(): ToolSpec[];
  call(name: string, args: unknown, signal: AbortSignal): Promise<ToolOutput>;
}

export function buildServer(tools: ToolProvider, onRead?: (ids: string[]) => void): Server {
  const server = new Server({ name: 'singularity-brain', version: '0.1.0' }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: tools.specs().map((s) => ({
      name: s.name,
      description: s.description,
      inputSchema: s.inputSchema as { type: 'object' },
      // run_script может обращаться к внешним серверам, поэтому не помечен как чтение.
      annotations: { readOnlyHint: s.name !== 'run_script' && s.name !== 'save_script' },
    })),
  }));
  server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
    const result = await tools.call(request.params.name, request.params.arguments, extra.signal);
    if (result.readIds.length) onRead?.(result.readIds);
    const images = (result.images ?? []).map((i) => ({ type: 'image' as const, data: i.data, mimeType: i.mime }));
    return { content: [{ type: 'text' as const, text: result.text }, ...images], isError: result.isError };
  });
  return server;
}
