/** Провайдеры против заглушки API: формат запросов, поток и круг вызова инструмента. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { anthropicProvider } from '../src/chat/providers/anthropic';
import { geminiProvider } from '../src/chat/providers/gemini';
import { ollamaProvider } from '../src/chat/providers/ollama';
import { openaiProvider } from '../src/chat/providers/openai';
import { openrouterProvider } from '../src/chat/providers/openrouter';
import type { Provider } from '../src/chat/types';

let server: Server;
let url: string;
const bodies: Record<string, any[]> = {};
const sse = (events: [string | null, unknown][]) => events.map(([e, d]) => `${e ? `event: ${e}\n` : ''}data: ${typeof d === 'string' ? d : JSON.stringify(d)}\n\n`).join('');

function reply(path: string, turn: number): [string, string] {
  const first = turn === 0;
  if (path.startsWith('/v1/messages')) {
    const block = first ? { type: 'tool_use', id: 't1', name: 'get_note', input: {} } : { type: 'text', text: '' };
    const delta = first ? { type: 'input_json_delta', partial_json: '{"id":"a"}' } : { type: 'text_delta', text: 'готово' };
    return ['text/event-stream', sse([
      ['message_start', { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', content: [], model: 'x', stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } }],
      ['content_block_start', { type: 'content_block_start', index: 0, content_block: block }],
      ['content_block_delta', { type: 'content_block_delta', index: 0, delta }],
      ['content_block_stop', { type: 'content_block_stop', index: 0 }],
      ['message_delta', { type: 'message_delta', delta: { stop_reason: first ? 'tool_use' : 'end_turn' }, usage: { output_tokens: 2 } }],
      ['message_stop', { type: 'message_stop' }],
    ])];
  }
  if (path === '/responses') {
    const output = first ? [{ type: 'function_call', call_id: 't1', name: 'get_note', arguments: '{"id":"a"}' }] : [];
    const events: [string, unknown][] = first ? [] : [['response.output_text.delta', { type: 'response.output_text.delta', delta: 'готово' }]];
    events.push(['response.completed', { type: 'response.completed', response: { output } }]);
    return ['text/event-stream', sse(events)];
  }
  if (path === '/chat/completions') {
    const delta = first ? { tool_calls: [{ index: 0, id: 't1', type: 'function', function: { name: 'get_note', arguments: '{"id":"a"}' } }] } : { content: 'готово' };
    return ['text/event-stream', sse([[null, { choices: [{ index: 0, delta }] }], [null, '[DONE]']])];
  }
  if (path.includes(':streamGenerateContent')) {
    const parts = first ? [{ functionCall: { id: 't1', name: 'get_note', args: { id: 'a' } }, thoughtSignature: 'c2ln' }] : [{ text: 'готово' }];
    return ['text/event-stream', sse([[null, { candidates: [{ content: { role: 'model', parts }, finishReason: 'STOP' }] }]])];
  }
  const message = first ? { role: 'assistant', content: '', tool_calls: [{ function: { name: 'get_note', arguments: { id: 'a' } } }] } : { role: 'assistant', content: 'готово' };
  return ['application/x-ndjson', `${JSON.stringify({ message, done: false })}\n${JSON.stringify({ done: true })}\n`];
}

beforeAll(async () => {
  server = createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => (raw += d));
    req.on('end', () => {
      const path = req.url!.split('?')[0];
      const list = (bodies[path] ??= []);
      list.push(JSON.parse(raw));
      const [type, body] = reply(path, list.length - 1);
      res.writeHead(200, { 'content-type': type }).end(body);
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
afterAll(() => { server.close(); });

async function exercise(provider: Provider) {
  for (const key of Object.keys(bodies)) delete bodies[key];
  let text = '';
  const calls: unknown[] = [];
  await provider.run({
    model: 'claude-opus-5-6', system: 's', messages: [{ role: 'user', content: 'привет' }],
    tools: [{ name: 'get_note', description: 'd', inputSchema: { type: 'object', properties: { id: { type: 'string' } } } }],
    callTool: async (name, args) => { calls.push([name, args]); return { text: 'ЗАМЕТКА' }; },
    onText: (d) => (text += d), signal: new AbortController().signal,
  });
  expect(text).toBe('готово');
  expect(calls).toEqual([['get_note', { id: 'a' }]]);
  return Object.values(bodies)[0];
}

describe('провайдеры на заглушке', () => {
  it('Anthropic', async () => {
    const [first, second] = await exercise(anthropicProvider('k', url));
    expect(first.fallbacks).toBe('default');
    expect(second.messages.at(-1).content[0]).toMatchObject({ type: 'tool_result', tool_use_id: 't1' });
  });
  it('OpenAI', async () => {
    const [, second] = await exercise(openaiProvider('k', url));
    expect(second.input.at(-1)).toMatchObject({ type: 'function_call_output', call_id: 't1' });
  });
  it('OpenRouter', async () => {
    const [, second] = await exercise(openrouterProvider('k', url));
    expect(second.messages.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 't1' });
  });
  it('Gemini возвращает thoughtSignature', async () => {
    const [, second] = await exercise(geminiProvider('k', url));
    expect(second.contents.at(-2).parts[0].thoughtSignature).toBe('c2ln');
    expect(second.contents.at(-1).parts[0].functionResponse.id).toBe('t1');
  });
  it('Ollama', async () => {
    const [, second] = await exercise(ollamaProvider(url));
    expect(second.messages.at(-1)).toMatchObject({ role: 'tool', tool_name: 'get_note' });
  });
});
