import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

mkdirSync('dist-mcp', { recursive: true });
await build({
  entryPoints: ['src/knowledge/tree.ts'], outfile: 'dist-mcp/tree.mjs', bundle: true, platform: 'node', format: 'esm',
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
const { loadTree, checkTree } = await import(pathToFileURL(resolve('dist-mcp/tree.mjs')));
const tree = loadTree(resolve(process.argv[2] ?? 'knowledge'));
const errors = checkTree(tree);
for (const error of errors) console.error(error);
for (const s of tree.skills) console.log(`${s.id}: ~${s.tokens} токенов`);
console.log(`Скиллов: ${tree.skills.length}, ошибок: ${errors.length}`);
process.exit(errors.length ? 1 : 0);
