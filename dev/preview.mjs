// Интерфейс без Electron: собирает renderer с заглушкой и раздаёт его. node dev/preview.mjs [порт]
import { build } from 'esbuild';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));

export async function stubScript() {
  const { outputFiles } = await build({ entryPoints: [join(root, 'dev/stub.ts')], bundle: true, format: 'iife', write: false, logLevel: 'error' });
  return outputFiles[0].text;
}

export async function serve(port = 5199) {
  const script = await stubScript();
  const server = await createServer({
    root: join(root, 'src/renderer'), configFile: false, logLevel: 'error', server: { port, strictPort: true, hmr: false },
    plugins: [{
      name: 'stub',
      configureServer(s) { s.middlewares.use('/stub.js', (_q, r) => { r.setHeader('content-type', 'text/javascript'); r.end(script); }); },
      transformIndexHtml: { order: 'post', handler: () => [{ tag: 'script', attrs: { src: '/stub.js' }, injectTo: 'head' }] },
    }],
  });
  await server.listen();
  return server;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2]) || 5199;
  await serve(port);
  console.log(`http://localhost:${port}/?stub=busy  или  ?stub=empty`);
}
