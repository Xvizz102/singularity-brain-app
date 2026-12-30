import type { ErrorKind, ProviderId } from '../shared/types';

export const NO_KEY = 'Не задан ключ API. Добавьте его в настройках.';

/** Определяет вид ошибки по коду ответа и тексту: у каждого SDK они свои. */
export function errorKind(provider: ProviderId, error: unknown): ErrorKind {
  const { status, message = '', cause } = (error ?? {}) as { status?: unknown; message?: string; cause?: { code?: string } };
  if (message === NO_KEY) return 'no-key';
  const offline = /fetch failed|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|Connection error|network/i.test(`${message} ${cause?.code ?? ''}`);
  if (provider === 'claude-code') {
    if (/не найден/.test(message)) return 'no-claude';
    if (/\/login|not logged in|invalid api key|authentication|oauth token/i.test(message)) return 'claude-login';
  } else if (provider === 'ollama') {
    if (offline || /не отвечает|не запущена/i.test(message)) return 'no-ollama';
  } else if (status === 401 || status === 403 || /api key not valid|invalid.{0,10}api.?key|\b401\b/i.test(message)) return 'bad-key';
  if (status === 429 || /\b429\b|rate limit|quota|usage limit|hit your limit/i.test(message)) return 'limit';
  return offline ? 'network' : 'other';
}
