import { getJson, type Fetch } from './net';

import type { Assessment, Candidate, Ecosystem } from '../shared/packs';
export type { Assessment, Candidate, Ecosystem };
export interface SearchOptions { limit: number; godotVersion?: string; language?: string }
export interface SearchSource {
  id: Ecosystem;
  search(query: string, opts: SearchOptions): Promise<Candidate[]>;
}

const q = encodeURIComponent;
const day = (s?: string) => s?.slice(0, 10);

export const NPM_NAME = /^(@[a-z0-9~][a-z0-9._~-]*\/)?[a-z0-9~][a-z0-9._~-]*$/;
export const PYPI_NAME = /^[A-Za-z0-9]([A-Za-z0-9._-]*[A-Za-z0-9])?$/;
export const VERSION = /^[0-9][0-9A-Za-z.+!-]*$/;

export async function npmDetails(name: string, version: string | undefined, fetcher?: Fetch) {
  if (!NPM_NAME.test(name)) throw new Error('Invalid npm package name');
  const doc = await getJson(`https://registry.npmjs.org/${name.replace('/', '%2F')}`, {}, fetcher);
  const picked = version ?? doc['dist-tags']?.latest;
  const v = doc.versions?.[picked];
  if (!v || !VERSION.test(picked)) throw new Error(`${name} has no version ${picked}`);
  return { doc, v, version: picked as string };
}

export async function pypiDetails(name: string, version: string | undefined, fetcher?: Fetch) {
  if (!PYPI_NAME.test(name) || (version && !VERSION.test(version))) throw new Error('Invalid PyPI name or version');
  return getJson(`https://pypi.org/pypi/${name}${version ? `/${version}` : ''}/json`, {}, fetcher);
}

const spdx = (l: unknown): string | undefined =>
  typeof l === 'string' ? l.slice(0, 60) : (l as { type?: string } | undefined)?.type;

export function defaultSources(fetcher?: Fetch): SearchSource[] {
  const npm: SearchSource = {
    id: 'npm',
    async search(query, { limit }) {
      const found = await getJson(`https://registry.npmjs.org/-/v1/search?text=${q(query)}&size=${limit}`, {}, fetcher);
      return Promise.all(found.objects.map(async (o: any): Promise<Candidate> => {
        const p = o.package;
        const base: Candidate = {
          source: 'npm', name: p.name, version: p.version, description: p.description ?? '', url: p.links?.npm,
          repo: p.links?.repository, license: spdx(p.license ?? o.license), updated: day(p.date), downloads: o.downloads?.weekly,
        };
        try {
          const { v } = await npmDetails(p.name, p.version, fetcher);
          base.license ??= spdx(v.license);
          base.requires = v.engines?.node ? `node ${v.engines.node}` : undefined;
          base.deprecated = v.deprecated;
          base.installScripts = Boolean(v.hasInstallScript || v.scripts?.preinstall || v.scripts?.install || v.scripts?.postinstall);
        } catch { /* карточки хватит без деталей */ }
        return base;
      }));
    },
  };
  // У PyPI нет поиска: проверяем имена из запроса. Имена модель берёт из поиска GitHub или из своих знаний.
  const pypi: SearchSource = {
    id: 'pypi',
    async search(query, { limit }) {
      const names = [...new Set(query.split(/[\s,]+/).filter((n) => PYPI_NAME.test(n) && n.length > 1))].slice(0, limit);
      const found = await Promise.all(names.map(async (name): Promise<Candidate | null> => {
        try {
          const d = await pypiDetails(name, undefined, fetcher);
          const i = d.info;
          const uploads = (d.urls ?? []).map((u: any) => u.upload_time_iso_8601).sort();
          return {
            source: 'pypi', name: i.name, version: i.version, description: i.summary ?? '', url: i.package_url,
            repo: Object.values(i.project_urls ?? {}).find((u) => /github\.com|gitlab\.com/.test(String(u))) as string | undefined,
            license: i.license_expression || i.license?.split('\n')[0].slice(0, 60) ||
              i.classifiers?.find((c: string) => c.startsWith('License ::'))?.split(' :: ').at(-1),
            updated: day(uploads.at(-1)), requires: i.requires_python ? `python ${i.requires_python}` : undefined,
            deprecated: i.yanked ? i.yanked_reason || 'yanked release' : undefined,
            installScripts: !(d.urls ?? []).some((u: any) => u.packagetype === 'bdist_wheel'),
            vulnerabilities: (d.vulnerabilities ?? []).filter((v: any) => !v.withdrawn).map((v: any) => v.id),
          };
        } catch {
          return null;
        }
      }));
      return found.filter((c): c is Candidate => c !== null);
    },
  };
  const crates: SearchSource = {
    id: 'crates',
    async search(query, { limit }) {
      const d = await getJson(`https://crates.io/api/v1/crates?q=${q(query)}&per_page=${limit}`, {}, fetcher);
      return Promise.all(d.crates.map(async (c: any): Promise<Candidate> => {
        const version = c.max_stable_version ?? c.max_version;
        const card: Candidate = {
          source: 'crates', name: c.name, version, description: c.description ?? '',
          url: `https://crates.io/crates/${c.name}`, repo: c.repository ?? undefined, updated: day(c.updated_at), downloads: c.recent_downloads,
        };
        try {
          const { version: v } = await getJson(`https://crates.io/api/v1/crates/${q(c.name)}/${q(version)}`, {}, fetcher);
          card.license = v.license ?? undefined;
          card.requires = v.rust_version ? `rust ${v.rust_version}` : undefined;
        } catch { /* карточки хватит без деталей */ }
        return card;
      }));
    },
  };
  const github: SearchSource = {
    id: 'github',
    async search(query, { limit, language }) {
      const full = language ? `${query} language:${language}` : query;
      const d = await getJson(`https://api.github.com/search/repositories?q=${q(full)}&per_page=${limit}`, {}, fetcher);
      return d.items.map((r: any): Candidate => ({
        source: 'github', name: r.full_name, description: r.description ?? '', url: r.html_url, repo: r.html_url,
        license: r.license?.spdx_id, updated: day(r.pushed_at), stars: r.stargazers_count, archived: r.archived,
      }));
    },
  };
  const mcp: SearchSource = {
    id: 'mcp',
    async search(query, { limit }) {
      const d = await getJson(`https://registry.modelcontextprotocol.io/v0.1/servers?search=${q(query)}&version=latest&limit=${limit}`, {}, fetcher);
      return (d.servers ?? []).map((entry: any): Candidate => {
        const s = entry.server ?? entry;
        const meta = entry._meta?.['io.modelcontextprotocol.registry/official'];
        return {
          source: 'mcp', name: s.name, version: s.version, description: s.description ?? '', repo: s.repository?.url,
          url: s.remotes?.[0]?.url ?? s.repository?.url, updated: day(meta?.updatedAt),
          requires: s.packages?.map((p: any) => `${p.registryType}:${p.identifier}@${p.version}`).join(', '),
        };
      });
    },
  };
  const godot: SearchSource = {
    id: 'godot',
    async search(query, { limit, godotVersion }) {
      const version = godotVersion ? `&godot_version=${q(godotVersion)}` : '';
      const d = await getJson(`https://godotengine.org/asset-library/api/asset?filter=${q(query)}&max_results=${limit}${version}`, {}, fetcher);
      return Promise.all(d.result.slice(0, limit).map(async (a: any): Promise<Candidate> => {
        const full = await getJson(`https://godotengine.org/asset-library/api/asset/${q(a.asset_id)}`, {}, fetcher);
        return {
          source: 'godot', name: String(a.asset_id), version: full.version_string, description: `${full.title}: ${String(full.description ?? '').slice(0, 300)}`,
          url: `https://godotengine.org/asset-library/asset/${a.asset_id}`, repo: full.browse_url, license: full.cost,
          updated: day(full.modify_date), requires: `godot ${full.godot_version}`,
        };
      }));
    },
  };
  return [github, npm, pypi, crates, mcp, godot];
}

/** Ищет по всем выбранным источникам. Отказ одного не роняет остальные и виден в ответе. */
export async function searchAll(sources: SearchSource[], query: string, opts: SearchOptions, only?: Ecosystem[]) {
  const chosen = sources.filter((s) => !only?.length || only.includes(s.id));
  const settled = await Promise.allSettled(chosen.map((s) => s.search(query.slice(0, 200), opts)));
  return {
    candidates: settled.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])),
    failed: chosen.flatMap((s, i) => {
      const r = settled[i];
      return r.status === 'rejected' ? [`${s.id}: ${(r.reason as Error).message}`] : [];
    }),
  };
}

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}

async function osv(c: Candidate, fetcher?: Fetch): Promise<string[] | undefined> {
  const ecosystem = { npm: 'npm', pypi: 'PyPI', crates: 'crates.io' }[c.source as 'npm'];
  if (!ecosystem || !c.version) return undefined;
  try {
    const d = await getJson('https://api.osv.dev/v1/query', { method: 'POST', body: JSON.stringify({ version: c.version, package: { name: c.name, ecosystem } }) }, fetcher);
    return (d.vulns ?? []).map((v: any) => v.id);
  } catch {
    return undefined;
  }
}

async function npmAdvisories(c: Candidate, fetcher?: Fetch): Promise<string[] | undefined> {
  try {
    const d = await getJson('https://registry.npmjs.org/-/npm/v1/security/advisories/bulk', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ [c.name]: [c.version] }),
    }, fetcher);
    return (d[c.name] ?? []).map((a: any) => `${a.severity}: ${a.url}`);
  } catch {
    return undefined;
  }
}

const WARNINGS = {
  ru: {
    unchecked: 'уязвимости не проверены', vulns: (n: number) => `известные уязвимости: ${n}`, noLicense: 'лицензия не указана',
    copyleft: (l: string) => `копилефт: ${l}`, archived: 'репозиторий в архиве', deprecated: (d: string) => `помечен устаревшим: ${d}`,
    stale: (d: string) => `не обновлялся с ${d}`, scripts: 'нужны скрипты установки', noRepo: 'нет ссылки на репозиторий',
    twin: (n: string) => `имя почти как у гораздо более известного «${n}»: возможна подделка`,
  },
  en: {
    unchecked: 'vulnerabilities not checked', vulns: (n: number) => `known vulnerabilities: ${n}`, noLicense: 'no license',
    copyleft: (l: string) => `copyleft: ${l}`, archived: 'archived repo', deprecated: (d: string) => `deprecated: ${d}`,
    stale: (d: string) => `no updates since ${d}`, scripts: 'needs install scripts', noRepo: 'no repo link',
    twin: (n: string) => `name close to the far more popular "${n}": possible typosquat`,
  },
};

/** Сравнение 2-4 кандидатов. Приложение даёт факты и предупреждения, рекомендацию с причиной пишет агент. */
export async function compare(candidates: Candidate[], known: Candidate[], fetcher?: Fetch, now = Date.now(), lang: keyof typeof WARNINGS = 'ru'): Promise<Assessment[]> {
  const w = WARNINGS[lang];
  return Promise.all(candidates.slice(0, 4).map(async (c): Promise<Assessment> => {
    const vulnerabilities = c.vulnerabilities ?? (c.source === 'npm' && c.version ? await npmAdvisories(c, fetcher) : await osv(c, fetcher));
    const warnings: string[] = [];
    if (vulnerabilities === undefined) warnings.push(w.unchecked);
    else if (vulnerabilities.length) warnings.push(w.vulns(vulnerabilities.length));
    if (!c.license || c.license === 'NOASSERTION') warnings.push(w.noLicense);
    else if (/GPL/i.test(c.license)) warnings.push(w.copyleft(c.license));
    if (c.archived) warnings.push(w.archived);
    if (c.deprecated) warnings.push(w.deprecated(c.deprecated.slice(0, 200)));
    if (c.updated && now - Date.parse(c.updated) > 2 * 365 * 864e5) warnings.push(w.stale(c.updated));
    if (c.installScripts) warnings.push(w.scripts);
    if (!c.repo) warnings.push(w.noRepo);
    const popularity = (x: Candidate) => x.downloads ?? x.stars ?? 0;
    const plain = (s: string) => s.toLowerCase().replace(/[-_.]/g, '');
    const twin = known.find((o) => o.source === c.source && o.name !== c.name && distance(plain(o.name), plain(c.name)) <= 1 &&
      popularity(o) > 20 * Math.max(popularity(c), 1));
    if (twin) warnings.push(w.twin(twin.name));
    return { ...c, vulnerabilities, warnings };
  }));
}
