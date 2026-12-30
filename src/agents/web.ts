/** Чтение страницы из интернета: только GET, без внутренних адресов, с проверкой каждого перехода. */
import { lookup } from 'node:dns';
import { request as httpRequest, type IncomingMessage } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';

const blocked = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(net, bits, 'ipv4');

/** Для IPv6 разрешён только глобальный диапазон 2000::/3 без туннелей, ведущих к IPv4. */
const global6 = new BlockList();
global6.addSubnet('2000::', 3, 'ipv6');
const tunnels6 = new BlockList();
for (const [net, bits] of [['2001::', 32], ['2001:db8::', 32], ['2002::', 16]] as const) tunnels6.addSubnet(net, bits, 'ipv6');

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, 'ipv4');
  return family === 6 && global6.check(address, 'ipv6') && !tunnels6.check(address, 'ipv6');
}

export function checkUrl(value: string): URL {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error('Неверный адрес'); }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Только http и https');
  if (url.username || url.password) throw new Error('Адрес с паролем не открывается');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host) ? !isPublicAddress(host) : /(^|\.)(localhost|local|internal|home\.arpa)\.?$/i.test(host)) {
    throw new Error('Внутренние адреса закрыты');
  }
  return url;
}

/** Проверяются те самые адреса, к которым идёт соединение: подмена DNS между проверкой и запросом не проходит. */
const publicLookup: LookupFunction = (hostname, options, done) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return done(error, '', 4);
    if (!addresses.length || addresses.some((a) => !isPublicAddress(a.address))) return done(new Error('Внутренние адреса закрыты'), '', 4);
    if (options.all) (done as unknown as (e: null, a: typeof addresses) => void)(null, addresses);
    else done(null, addresses[0].address, addresses[0].family);
  });
};

const toText = (html: string): string =>
  html
    .replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\/?(p|div|br|li|h\d|tr|section|article)\b[^<>]*>/gi, '\n')
    .replace(/<[^<>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();

export async function fetchPage(value: string, signal: AbortSignal, redirects = 5): Promise<{ url: string; status: number; text: string }> {
  const url = checkUrl(value);
  const limit = AbortSignal.any([signal, AbortSignal.timeout(20_000)]);
  const response = await new Promise<IncomingMessage>((resolve, reject) => {
    const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
    send(url, { signal: limit, lookup: publicLookup, agent: false, headers: { 'user-agent': 'SingularityBrain', accept: 'text/*,application/json' } }, resolve)
      .on('error', reject)
      .end();
  });
  const status = response.statusCode ?? 0;
  if (status >= 300 && status < 400 && response.headers.location) {
    response.destroy();
    if (!redirects) throw new Error('Слишком много переадресаций');
    const next = new URL(response.headers.location, url);
    // Разрешение давалось на этот сервер: на другой переход только новым запросом.
    if (next.hostname !== url.hostname) return { url: url.href, status, text: `Переадресация на другой сервер: ${next.href}` };
    return fetchPage(next.href, signal, redirects - 1);
  }
  const type = response.headers['content-type'] ?? '';
  if (!/^(text\/|application\/(json|xml|xhtml))/i.test(type)) {
    response.destroy();
    throw new Error(`Не текст: ${type.slice(0, 100)}`);
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of response) {
    chunks.push(chunk as Buffer);
    if ((size += (chunk as Buffer).length) > 1_000_000) break;
  }
  response.destroy();
  const body = Buffer.concat(chunks).toString('utf8');
  return { url: url.href, status, text: (/html/i.test(type) ? toText(body) : body).slice(0, 40_000) };
}
