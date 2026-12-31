import OpenAI from 'openai';
import { MAX_TOOL_ROUNDS, TOO_MANY_ROUNDS, parseArgs, type Provider, type RunOptions } from '../types';

const NOT_CHAT = /audio|realtime|tts|transcribe|image|embedding|moderation|search|whisper|dall-e|instruct|sora/;

/** OpenAI через Responses API: новые модели вызывают инструменты только там. */
export function openaiProvider(apiKey: string, baseURL?: string): Provider {
  const client = new OpenAI({ apiKey, baseURL });
  return {
    async listModels() {
      const models: { id: string; created: number }[] = [];
      for await (const m of client.models.list()) models.push(m);
      return models
        .filter((m) => /^(gpt-|o\d)/.test(m.id) && !NOT_CHAT.test(m.id))
        .sort((a, b) => b.created - a.created)
        .map((m) => m.id);
    },
    async run(o: RunOptions) {
      const input: OpenAI.Responses.ResponseInputItem[] = o.messages.map((m) => ({ role: m.role, content: m.content }));
      const tools = o.tools.map((t) => ({ type: 'function' as const, name: t.name, description: t.description, parameters: t.inputSchema, strict: false }));
      const reasoning = /^(gpt-[5-9]|o\d)/.test(o.model);
      for (let round = 0; round < (o.maxRounds ?? MAX_TOOL_ROUNDS); round++) {
        const stream = await client.responses.create(
          {
            model: o.model, instructions: o.system, input, tools, stream: true, store: false,
            ...(reasoning ? { include: ['reasoning.encrypted_content' as const] } : {}),
            ...(reasoning && o.effort ? { reasoning: { effort: o.effort } } : {}),
          },
          { signal: o.signal },
        );
        let output: OpenAI.Responses.ResponseOutputItem[] | undefined;
        for await (const event of stream) {
          if (event.type === 'response.output_text.delta') o.onText(event.delta);
          else if (event.type === 'response.completed') {
            output = event.response.output;
            const u = event.response.usage;
            if (u) {
              const cached = u.input_tokens_details?.cached_tokens ?? 0;
              o.onUsage?.({ input: u.input_tokens - cached, output: u.output_tokens, cached });
            }
          }
          else if (event.type === 'response.incomplete') {
            o.onText('\n\n_Ответ обрезан провайдером._');
            return;
          } else if (event.type === 'response.failed') throw new Error(event.response.error?.message ?? 'OpenAI не смог ответить');
          else if (event.type === 'error') throw new Error(event.message);
        }
        if (!output) {
          if (o.signal.aborted) return;
          throw new Error('Поток оборвался до конца ответа');
        }
        const calls = output.filter((item) => item.type === 'function_call');
        if (!calls.length) return;
        input.push(...(output as OpenAI.Responses.ResponseInputItem[]));
        for (const call of calls) {
          const result = await o.callTool(call.name, parseArgs(call.arguments));
          input.push({ type: 'function_call_output', call_id: call.call_id, output: result.images?.length
            ? [{ type: 'input_text', text: result.text }, ...result.images.map((i) => ({ type: 'input_image' as const, detail: 'auto' as const, image_url: `data:${i.mime};base64,${i.data}` }))]
            : result.text });
        }
      }
      throw new Error(TOO_MANY_ROUNDS);
    },
  };
}
