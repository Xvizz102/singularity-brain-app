/** Видит ли модель картинки. Если не уверены, считаем что нет: снимок ей не предлагается. */
import type { Provider, RunOptions } from '../chat/types';
import type { ProviderId } from '../shared/types';

const cache = new Map<string, boolean>();

async function ask(provider: ProviderId, model: string): Promise<boolean> {
  if (provider === 'claude-code' || provider === 'anthropic' || provider === 'gemini') return true;
  if (provider === 'openai') return /^(gpt-(4o|4\.1|[5-9])|o[34](?!-mini-high)(?!-mini$))/.test(model) && !/^o3-mini/.test(model);
  if (provider === 'ollama') {
    const response = await fetch('http://127.0.0.1:11434/api/show', { method: 'POST', body: JSON.stringify({ model }), signal: AbortSignal.timeout(5_000) });
    return Boolean(((await response.json()) as { capabilities?: string[] }).capabilities?.includes('vision'));
  }
  const response = await fetch('https://openrouter.ai/api/v1/models', { signal: AbortSignal.timeout(20_000) });
  const { data } = (await response.json()) as { data: { id: string; architecture?: { input_modalities?: string[] } }[] };
  return Boolean(data.find((m) => m.id === model)?.architecture?.input_modalities?.includes('image'));
}

export async function sees(provider: ProviderId, model: string): Promise<boolean> {
  const key = `${provider}/${model}`;
  if (!cache.has(key)) {
    try { cache.set(key, await ask(provider, model)); } catch { return false; }
  }
  return cache.get(key)!;
}

/** Убирает инструменты со снимками у моделей, которые их не увидят. */
export function withVision(id: ProviderId, provider: Provider, check = sees): Provider {
  return {
    listModels: () => provider.listModels(),
    async run(o: RunOptions) {
      const blind = o.tools.some((t) => t.needsVision) && !(await check(id, o.model));
      return provider.run(blind ? { ...o, tools: o.tools.filter((t) => !t.needsVision) } : o);
    },
  };
}
