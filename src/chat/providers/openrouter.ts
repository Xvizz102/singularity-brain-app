import OpenAI from 'openai';
import { MAX_TOOL_ROUNDS, TOO_MANY_ROUNDS, parseArgs, type Provider, type RunOptions } from '../types';

export function openrouterProvider(apiKey: string, baseURL = 'https://openrouter.ai/api/v1'): Provider {
  const client = new OpenAI({ apiKey, baseURL });
  return {
    async listModels() {
      const response = await fetch(`${baseURL}/models`, { signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error(`OpenRouter ответил ${response.status}`);
      const { data } = (await response.json()) as { data: { id: string; supported_parameters?: string[] }[] };
      return data.filter((m) => m.supported_parameters?.includes('tools')).map((m) => m.id).sort();
    },
    async run(o: RunOptions) {
      const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
        { role: 'system', content: o.system },
        ...o.messages.map((m) => ({ role: m.role, content: m.content })),
      ];
      const tools = o.tools.map((t) => ({ type: 'function' as const, function: { name: t.name, description: t.description, parameters: t.inputSchema } }));
      for (let round = 0; round < (o.maxRounds ?? MAX_TOOL_ROUNDS); round++) {
        const stream = await client.chat.completions.create({ model: o.model, messages, ...(tools.length ? { tools } : {}), stream: true, stream_options: { include_usage: true }, ...(o.effort ? { reasoning: { effort: o.effort } } : {}) }, { signal: o.signal });
        let text = '';
        const calls: { id: string; name: string; args: string }[] = [];
        const reasoning: unknown[] = [];
        for await (const chunk of stream) {
          const failure = (chunk as { error?: { message?: string } }).error;
          if (failure) throw new Error(failure.message ?? 'OpenRouter не смог ответить');
          if (chunk.usage) {
            const cached = chunk.usage.prompt_tokens_details?.cached_tokens ?? 0;
            o.onUsage?.({ input: chunk.usage.prompt_tokens - cached, output: chunk.usage.completion_tokens, cached });
          }
          const delta = chunk.choices?.[0]?.delta;
          if (!delta) continue;
          if (delta.content) { text += delta.content; o.onText(delta.content); }
          const details = (delta as { reasoning_details?: unknown[] }).reasoning_details;
          if (details) reasoning.push(...details);
          for (const part of delta.tool_calls ?? []) {
            const call = (calls[part.index] ??= { id: '', name: '', args: '' });
            if (part.id) call.id = part.id;
            if (part.function?.name) call.name = part.function.name;
            call.args += part.function?.arguments ?? '';
          }
        }
        const made = calls.filter(Boolean);
        if (!made.length) return;
        messages.push({
          role: 'assistant',
          content: text || null,
          tool_calls: made.map((c) => ({ id: c.id, type: 'function' as const, function: { name: c.name, arguments: c.args || '{}' } })),
          ...(reasoning.length ? { reasoning_details: reasoning } : {}),
        });
        // В сообщении инструмента картинки нет места: она идёт следом от имени пользователя.
        const pictures: OpenAI.Chat.ChatCompletionContentPart[] = [];
        for (const call of made) {
          const result = await o.callTool(call.name, parseArgs(call.args));
          messages.push({ role: 'tool', tool_call_id: call.id, content: result.text });
          for (const i of result.images ?? []) pictures.push({ type: 'image_url', image_url: { url: `data:${i.mime};base64,${i.data}` } });
        }
        if (pictures.length) messages.push({ role: 'user', content: [{ type: 'text', text: 'Images returned by the tools above:' }, ...pictures] });
      }
      throw new Error(TOO_MANY_ROUNDS);
    },
  };
}
