import { untar, LIMITS, type Limits, type Unpacked } from './archive';
import { getBytes, sha256, type Fetch } from './net';

export interface Repo { owner: string; repo: string; ref?: string }

export function parseRepo(input: string): Repo {
  const match = /^(?:https:\/\/github\.com\/|git@github\.com:)?([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?(?:\/(?:tree|commit|releases\/tag)\/([A-Za-z0-9._/-]{1,200}))?\/?$/.exec(input.trim());
  if (!match || match[2] === '.' || match[2] === '..' || match[3]?.includes('..')) throw new Error('Нужен адрес вида https://github.com/владелец/репозиторий');
  return { owner: match[1], repo: match[2], ref: match[3] };
}

/** Коммит берётся из git-протокола: без токена и без лимитов REST API. */
export async function resolveCommit({ owner, repo, ref }: Repo, fetcher?: Fetch): Promise<string> {
  if (ref && /^[0-9a-f]{40}$/.test(ref)) return ref;
  const text = (await getBytes(`https://github.com/${owner}/${repo}.git/info/refs?service=git-upload-pack`, 20e6, {}, fetcher)).toString('utf8');
  const refs = new Map<string, string>();
  for (const m of text.matchAll(/(?:^|\n)(?:0000)?[0-9a-f]{4}([0-9a-f]{40}) ([^\0\n]+)/g)) refs.set(m[2], m[1]);
  const names = ref ? [`refs/tags/${ref}^{}`, `refs/tags/${ref}`, `refs/heads/${ref}`] : ['HEAD'];
  for (const name of names) {
    const sha = refs.get(name);
    if (sha) return sha;
  }
  throw new Error(ref ? `Нет ветки или тега «${ref}»` : 'Репозиторий пуст или недоступен');
}

export interface Snapshot extends Unpacked { owner: string; repo: string; commit: string; url: string; hash: string }

/** Снимок одного коммита архивом: git не запускается, значит нет ни hooks, ни подмодулей. */
export async function snapshot(input: string, keep: (path: string, size: number) => boolean, fetcher?: Fetch, limits: Limits = LIMITS): Promise<Snapshot> {
  const parsed = parseRepo(input);
  const { owner, repo } = parsed;
  const commit = await resolveCommit(parsed, fetcher);
  const gz = await getBytes(`https://codeload.github.com/${owner}/${repo}/tar.gz/${commit}`, limits.compressed, {}, fetcher);
  // GitHub кладёт всё в папку repo-commit: снимаем её.
  const strip = (path: string) => path.slice(path.indexOf('/') + 1);
  const unpacked = await untar(gz, (path, size) => path.includes('/') && keep(strip(path), size), limits);
  return {
    ...unpacked,
    entries: unpacked.entries.filter((e) => e.path.includes('/')).map((e) => ({ ...e, path: strip(e.path) })),
    skippedLinks: unpacked.skippedLinks.map(strip),
    owner, repo, commit, url: `https://github.com/${owner}/${repo}`, hash: sha256(gz),
  };
}
