import { createHash } from 'node:crypto';

export type Fetch = typeof fetch;

/** Сеть только по https и только к известным хостам, включая каждый шаг переадресации. */
export const HOSTS = [
  'github.com', 'codeload.github.com', 'api.github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com',
  'gitlab.com', 'codeberg.org', 'bitbucket.org',
  'registry.npmjs.org', 'pypi.org', 'files.pythonhosted.org', 'crates.io',
  'registry.modelcontextprotocol.io', 'godotengine.org', 'api.osv.dev',
];

export async function request(url: string, init: RequestInit = {}, fetcher: Fetch = fetch): Promise<Response> {
  let target = new URL(url);
  for (let hop = 0; hop < 5; hop++) {
    if (target.protocol !== 'https:' || target.username || target.port || !HOSTS.includes(target.hostname)) {
      throw new Error(`Адрес не разрешён: ${target.origin}`);
    }
    const timeout = AbortSignal.timeout(120_000);
    const res = await fetcher(target.href, {
      ...init,
      redirect: 'manual',
      signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
      headers: { 'user-agent': 'singularity-brain', ...(init.headers as Record<string, string> | undefined) },
    });
    const location = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
    if (!location) return res;
    target = new URL(location, target);
  }
  throw new Error('Слишком много переадресаций');
}

export async function getBytes(url: string, maxBytes: number, init: RequestInit = {}, fetcher?: Fetch): Promise<Buffer> {
  const res = await request(url, init, fetcher);
  if (!res.ok) throw new Error(`${new URL(url).hostname} ответил ${res.status}`);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > maxBytes) throw new Error(`Ответ больше предела ${Math.round(maxBytes / 1e6)} МБ`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export const getJson = async <T = any>(url: string, init: RequestInit = {}, fetcher?: Fetch): Promise<T> =>
  JSON.parse((await getBytes(url, 30e6, init, fetcher)).toString('utf8')) as T;

export const sha256 = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');
