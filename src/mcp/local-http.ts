/** Временный MCP по HTTP на 127.0.0.1: через него Claude Code пользуется инструментами приложения. */
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { buildServer, type ToolProvider } from './build-server';

export async function startLocalMcp(tools: ToolProvider): Promise<{ url: string; token: string; close(): void }> {
  const token = randomBytes(32).toString('hex');
  const http = createServer(async (req, res) => {
    // Запросы из браузера (с Origin) и без токена не принимаются.
    if (req.headers.origin || req.headers.authorization !== `Bearer ${token}`) {
      res.writeHead(403).end();
      return;
    }
    if (req.method !== 'POST') {
      res.writeHead(405).end();
      return;
    }
    const server = buildServer(tools);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => void server.close());
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res);
    } catch {
      if (!res.headersSent) res.writeHead(500).end();
    }
  });
  await new Promise<void>((done) => http.listen(0, '127.0.0.1', done));
  const { port } = http.address() as { port: number };
  return { url: `http://127.0.0.1:${port}/mcp`, token, close: () => { http.close(); http.closeAllConnections(); } };
}
