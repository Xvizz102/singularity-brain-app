/**
 * Польза английской базы: 20 запросов, попадание в нужную заметку и токены ответа инструментов.
 * node scripts/measure.mjs [--tokens]   (--tokens считает токены через `claude -p`, это платные вызовы)
 */
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const BASELINE = 'origin/main';
// Без MEASURE_MODEL берётся модель `claude` по умолчанию.
const MODEL = process.env.MEASURE_MODEL;
const queries = JSON.parse(readFileSync(join(ROOT, 'scripts/measure-queries.json'), 'utf8'));

async function loadBase(root) {
  const out = join(mkdtempSync(join(tmpdir(), 'measure-')), 'base.mjs');
  await build({
    entryPoints: [join(root, 'src/knowledge/base.ts')], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'error',
    nodePaths: [join(ROOT, 'node_modules')],
    banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  });
  return (await import(pathToFileURL(out))).KnowledgeBase.load(join(root, 'knowledge'), true);
}

const old = mkdtempSync(join(tmpdir(), 'baseline-'));
execFileSync('sh', ['-c', `git -C "${ROOT}" archive ${BASELINE} src knowledge | tar x -C "${old}"`]);
symlinkSync(join(ROOT, 'node_modules'), join(old, 'node_modules'));
const before = await loadBase(old);
const now = await loadBase(ROOT);

const full = (n, t) => ({ id: n.id, title: t.title, category: n.category, kind: n.kind, tags: n.tags, links: n.links, sources: n.sources, body: t.body });
const variants = {
  'было: русская база, старый поиск': { base: before, q: 'ru', text: (n) => n, search: (q) => before.search(q, { limit: 5 }) },
  'русская база, поиск с основами': { base: now, q: 'ru', text: (n) => n.ru, search: (q) => now.search(q, { limit: 5, lang: 'ru' }) },
  'английская база': { base: now, q: 'en', text: (n) => n, search: (q) => now.search(q, { limit: 5 }) },
};

function tokens(text) {
  const out = execFileSync('claude', ['-p', '--output-format', 'json', ...(MODEL ? ['--model', MODEL] : []), '--tools', '', '--system-prompt', 'Answer: ok',
    '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence'], { input: text, cwd: tmpdir(), maxBuffer: 1 << 26 });
  const u = JSON.parse(out).usage;
  return u.input_tokens + u.cache_creation_input_tokens + u.cache_read_input_tokens;
}

const count = process.argv.includes('--tokens');
const empty = count ? tokens('.') : 0;
const rows = [];
for (const [name, v] of Object.entries(variants)) {
  let top1 = 0, top5 = 0;
  const payloads = [], missed = [];
  for (const query of queries) {
    const hits = v.search(query[v.q]);
    const rank = hits.findIndex((h) => query.expect.includes(h.id));
    if (rank === 0) top1++;
    if (rank >= 0) top5++;
    else missed.push(query[v.q]);
    const note = v.base.get(query.expect[0]);
    payloads.push({ search: hits, note: full(note, v.text(note)) });
  }
  const chars = (key) => payloads.reduce((sum, p) => sum + JSON.stringify(p[key]).length, 0);
  const row = { name, top1, top5, searchChars: chars('search'), noteChars: chars('note'), missed };
  if (count) {
    row.searchTokens = tokens(payloads.map((p) => JSON.stringify(p.search)).join('\n')) - empty;
    row.noteTokens = tokens(payloads.map((p) => JSON.stringify(p.note)).join('\n')) - empty;
    row.baseTokens = tokens(v.base.notes.map((n) => `${v.text(n).title}\n${v.text(n).body}`).join('\n\n')) - empty;
  }
  rows.push(row);
}
console.log(JSON.stringify({ model: MODEL ?? 'default', queries: queries.length, rows }, null, 1));
