import Anthropic from '@anthropic-ai/sdk';
import { MAX_TOOL_ROUNDS, TOO_MANY_ROUNDS, type Provider, type RunOptions } from '../types';

/** Модели, для которых документация советует серверный fallback при отказе. */
const WITH_FALLBACK = /^claude-(fable-5-[12]|opus-5(-[56])?|sonnet-5-[56])$/;

export function anthropicProvider(apiKey: string, baseURL?: string): Provider {
  const client = new Anthropic({ apiKey, authToken: null, baseURL });
  return {
    async listModels() {
      const ids: string[] = [];
      for await (const model of client.models.list()) ids.push(model.id);
      return ids;
    },
    async run(o: RunOptions) {
      const messages: Anthropic.Beta.BetaMessageParam[] = o.messages.map((m) => ({ role: m.role, content: m.content }));
      const tools = o.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema as Anthropic.Beta.BetaTool.InputSchema }));
      const fallback = WITH_FALLBACK.test(o.model)
        ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }
        : {};
      for (let round = 0; round < (o.maxRounds ?? MAX_TOOL_ROUNDS); round++) {
        const stream = client.beta.messages.stream(
          { model: o.model, max_tokens: 16000, system: o.system, messages, tools, ...fallback, ...(o.effort ? { output_config: { effort: o.effort } } : {}) },
          { signal: o.signal },
        );
        stream.on('text', (delta) => o.onText(delta));
        const reply = await stream.finalMessage();
        const u = reply.usage;
        o.onUsage?.({ input: u.input_tokens + (u.cache_creation_input_tokens ?? 0), output: u.output_tokens, cached: u.cache_read_input_tokens ?? 0 });
        if (reply.stop_reason === 'refusal') throw new Error('Модель отказалась отвечать на этот запрос');
        if (reply.stop_reason === 'max_tokens') o.onText('\n\n_Ответ обрезан по лимиту длины._');
        if (reply.stop_reason !== 'tool_use') return;
        // Блоки возвращаются без изменений, включая thinking.
        messages.push({ role: 'assistant', content: reply.content as Anthropic.Beta.BetaContentBlockParam[] });
        const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
        for (const block of reply.content) {
          if (block.type !== 'tool_use') continue;
          const result = await o.callTool(block.name, block.input);
          results.push({ type: 'tool_result', tool_use_id: block.id, is_error: result.isError, content: result.images?.length
              ? [{ type: 'text', text: result.text }, ...result.images.map((i) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: i.mime as 'image/jpeg', data: i.data } }))]
              : result.text });
        }
        messages.push({ role: 'user', content: results });
      }
      throw new Error(TOO_MANY_ROUNDS);
    },
  };
}
