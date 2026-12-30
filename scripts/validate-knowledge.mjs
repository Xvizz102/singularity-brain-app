import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

mkdirSync('dist-mcp', { recursive: true });
await build({
  entryPoints: ['src/knowledge/load.ts'], outfile: 'dist-mcp/load.mjs', bundle: true, platform: 'node', format: 'esm',
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
const { loadKnowledge } = await import(pathToFileURL(resolve('dist-mcp/load.mjs')));
const dir = resolve(process.argv[2] ?? 'knowledge');
const { notes, errors } = loadKnowledge(dir);
for (const error of errors) console.error(error);
console.log(`Заметок: ${notes.length}, ошибок: ${errors.length}`);
process.exit(errors.length ? 1 : 0);
