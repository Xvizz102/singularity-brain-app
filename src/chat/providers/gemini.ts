import type { Usage } from '../../shared/agents';
import { GoogleGenAI, type Content, type Part, type ThinkingLevel } from '@google/genai';
import { MAX_TOOL_ROUNDS, TOO_MANY_ROUNDS, type Provider, type RunOptions } from '../types';

export function geminiProvider(apiKey: string, baseUrl?: string): Provider {
  const ai = new GoogleGenAI({ apiKey, vertexai: false, ...(baseUrl ? { httpOptions: { baseUrl } } : {}) });
  return {
    async listModels() {
      const names: string[] = [];
      for await (const model of await ai.models.list()) {
        if (model.name && model.supportedActions?.includes('generateContent') && /gemini/.test(model.name)) {
          names.push(model.name.replace(/^models\//, ''));
        }
      }
      return names.sort().reverse();
    },
    async run(o: RunOptions) {
      const contents: Content[] = o.messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
      const functionDeclarations = o.tools.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: t.inputSchema }));
      for (let round = 0; round < (o.maxRounds ?? MAX_TOOL_ROUNDS); round++) {
        const stream = await ai.models.generateContentStream({
          model: o.model,
          contents,
          config: { systemInstruction: o.system, ...(functionDeclarations.length ? { tools: [{ functionDeclarations }] } : {}), abortSignal: o.signal,
            ...(o.effort ? { thinkingConfig: { thinkingLevel: o.effort.toUpperCase() as ThinkingLevel } } : {}) },
        });
        // Части возвращаются как пришли: в них thoughtSignature.
        const parts: Part[] = [];
        let usage: Usage | undefined;
        for await (const chunk of stream) {
          const u = chunk.usageMetadata;
          if (u) {
            const cached = u.cachedContentTokenCount ?? 0;
            usage = { input: (u.promptTokenCount ?? 0) - cached, output: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0), cached };
          }
          for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
            parts.push(part);
            if (part.text && !part.thought) o.onText(part.text);
          }
        }
        if (usage) o.onUsage?.(usage);
        const calls = parts.flatMap((p) => (p.functionCall ? [p.functionCall] : []));
        if (!calls.length) {
          if (!parts.some((p) => p.text)) throw new Error('Gemini вернул пустой ответ');
          return;
        }
        contents.push({ role: 'model', parts });
        const responses: Part[] = [];
        const pictures: Part[] = [];
        for (const call of calls) {
          const result = await o.callTool(call.name ?? '', call.args);
          responses.push({ functionResponse: { id: call.id, name: call.name, response: result.isError ? { error: result.text } : { result: result.text } } });
          for (const i of result.images ?? []) pictures.push({ inlineData: { mimeType: i.mime, data: i.data } });
        }
        contents.push({ role: 'user', parts: [...responses, ...pictures] });
      }
      throw new Error(TOO_MANY_ROUNDS);
    },
  };
}
