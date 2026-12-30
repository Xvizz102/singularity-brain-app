import { MAX_TOOL_ROUNDS, TOO_MANY_ROUNDS, type Provider, type RunOptions } from '../types';

interface ToolCall { function: { name: string; arguments: unknown } }
interface OllamaMessage { role: string; content: string; images?: string[]; thinking?: string; tool_calls?: ToolCall[]; tool_name?: string }

export function ollamaProvider(baseURL = 'http://127.0.0.1:11434'): Provider {
  return {
    async listModels() {
      const response = await fetch(`${baseURL}/api/tags`, { signal: AbortSignal.timeout(5_000) }).catch(() => {
        throw new Error('Ollama не отвечает. Запустите её на этом компьютере.');
      });
      if (!response.ok) throw new Error(`Ollama ответила ${response.status}`);
      const { models } = (await response.json()) as { models: { name: string }[] };
      return models.map((m) => m.name);
    },
    async run(o: RunOptions) {
      const messages: OllamaMessage[] = [{ role: 'system', content: o.system }, ...o.messages.map((m) => ({ role: m.role, content: m.content }))];
      const tools = o.tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.inputSchema } }));
      for (let round = 0; round < (o.maxRounds ?? MAX_TOOL_ROUNDS); round++) {
        const response = await fetch(`${baseURL}/api/chat`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ model: o.model, messages, tools, stream: true }),
          signal: o.signal,
        });
        if (!response.ok || !response.body) throw new Error(`Ollama ответила ${response.status}: ${(await response.text()).slice(0, 300)}`);
        const reply: OllamaMessage = { role: 'assistant', content: '', thinking: '', tool_calls: [] };
        const consume = (line: string) => {
          if (!line.trim()) return;
          const chunk = JSON.parse(line) as { error?: string; message?: Partial<OllamaMessage>; done?: boolean; prompt_eval_count?: number; eval_count?: number };
          if (chunk.done && chunk.eval_count !== undefined) o.onUsage?.({ input: chunk.prompt_eval_count ?? 0, output: chunk.eval_count });
          if (chunk.error) throw new Error(chunk.error);
          if (chunk.message?.content) { reply.content += chunk.message.content; o.onText(chunk.message.content); }
          reply.thinking += chunk.message?.thinking ?? '';
          reply.tool_calls!.push(...(chunk.message?.tool_calls ?? []));
        };
        const decoder = new TextDecoder();
        let buffer = '';
        for await (const bytes of response.body) {
          buffer += decoder.decode(bytes, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop()!;
          lines.forEach(consume);
        }
        consume(buffer);
        if (!reply.tool_calls!.length) return;
        messages.push(reply);
        const pictures: string[] = [];
        for (const call of reply.tool_calls!) {
          const result = await o.callTool(call.function.name, call.function.arguments);
          messages.push({ role: 'tool', tool_name: call.function.name, content: result.text });
          pictures.push(...(result.images ?? []).map((i) => i.data));
        }
        if (pictures.length) messages.push({ role: 'user', content: 'Images returned by the tools above:', images: pictures });
      }
      throw new Error(TOO_MANY_ROUNDS);
    },
  };
}
