import { build } from 'esbuild';

const common = {
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  logLevel: 'warning',
};
await build({ ...common, entryPoints: ['src/mcp/server.ts'], outfile: 'dist-mcp/server.mjs' });
await build({ ...common, entryPoints: ['src/scripts/sandbox-worker.ts'], outfile: 'dist-mcp/sandbox-worker.mjs' });
await build({ ...common, entryPoints: ['src/knowledge/tree.ts'], outfile: 'dist-mcp/tree.mjs' });
