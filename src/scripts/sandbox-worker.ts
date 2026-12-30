/**
 * Изолированный исполнитель скриптов. Код скрипта работает внутри QuickJS (WebAssembly):
 * там нет require, process, fetch и файлов. Наружу ведёт одна функция, которая
 * отправляет запрос на вызов инструмента родительскому процессу.
 */
import { parentPort, workerData } from 'node:worker_threads';
import variant from '@jitl/quickjs-singlefile-mjs-release-sync';
import { newQuickJSWASMModuleFromVariant, type QuickJSDeferredPromise } from 'quickjs-emscripten-core';

interface Init {
  code: string;
  params: unknown;
  tools: Record<string, string[]>;
  limits: { memoryBytes: number; cpuMs: number; maxCalls: number; maxLogChars: number };
}

const port = parentPort!;
const { code, params, tools, limits } = workerData as Init;

const quickjs = await newQuickJSWASMModuleFromVariant(variant);
const runtime = quickjs.newRuntime();
runtime.setMemoryLimit(limits.memoryBytes);
runtime.setMaxStackSize(512 * 1024);
let spent = 0;
let sliceStart = 0;
runtime.setInterruptHandler(() => spent + (Date.now() - sliceStart) > limits.cpuMs);
const vm = runtime.newContext();

const pending = new Map<number, QuickJSDeferredPromise>();
let nextId = 0;
let logs = '';
let finished = false;

function run<T>(fn: () => T): T {
  sliceStart = Date.now();
  try { return fn(); } finally { spent += Date.now() - sliceStart; }
}

function finish(message: { ok: boolean; value: string }): void {
  if (finished) return;
  finished = true;
  port.postMessage({ type: 'done', ...message, logs });
}

const callFn = vm.newFunction('__call', (server, tool, args) => {
  const deferred = vm.newPromise();
  const id = nextId++;
  if (id >= limits.maxCalls) {
    const error = vm.newError(`Слишком много вызовов инструментов (лимит ${limits.maxCalls})`);
    deferred.reject(error);
    error.dispose();
  } else {
    pending.set(id, deferred);
    port.postMessage({ type: 'call', id, server: vm.getString(server), tool: vm.getString(tool), args: vm.getString(args) });
  }
  return deferred.handle;
});
vm.setProp(vm.global, '__call', callFn);
callFn.dispose();

const logFn = vm.newFunction('__log', (line) => {
  if (logs.length < limits.maxLogChars) logs = (logs + vm.getString(line) + '\n').slice(0, limits.maxLogChars);
});
vm.setProp(vm.global, '__log', logFn);
logFn.dispose();

const prelude = `
(() => {
  const call = globalThis.__call, log = globalThis.__log;
  delete globalThis.__call; delete globalThis.__log;
  const tools = {};
  for (const [server, names] of Object.entries(${JSON.stringify(tools)})) {
    tools[server] = {};
    for (const name of names) {
      tools[server][name] = async (args) => {
        const text = await call(server, name, JSON.stringify(args ?? {}));
        try { return JSON.parse(text); } catch { return text; }
      };
    }
    Object.freeze(tools[server]);
  }
  globalThis.tools = Object.freeze(tools);
  const show = (v) => typeof v === 'string' ? v : JSON.stringify(v);
  globalThis.console = Object.freeze({ log: (...a) => log(a.map(show).join(' ')) });
  globalThis.params = ${JSON.stringify(params ?? {})};
})();
`;

const program = `(async () => {\n${code}\n})().then((r) => typeof r === 'string' ? r : JSON.stringify(r ?? null))`;

function describe(value: unknown): string {
  if (value && typeof value === 'object' && 'message' in value) return String((value as { message: unknown }).message);
  return typeof value === 'string' ? value : JSON.stringify(value);
}

let main: ReturnType<typeof vm.newPromise>['handle'] | undefined;

function step(): void {
  if (finished || !main) return;
  const jobs = run(() => runtime.executePendingJobs());
  if (jobs.error) {
    const message = describe(vm.dump(jobs.error));
    jobs.error.dispose();
    return finish({ ok: false, value: message });
  }
  const state = vm.getPromiseState(main);
  if (state.type === 'fulfilled') {
    const value = vm.getString(state.value);
    state.value.dispose();
    finish({ ok: true, value });
  } else if (state.type === 'rejected') {
    const message = describe(vm.dump(state.error));
    state.error.dispose();
    finish({ ok: false, value: message });
  } else if (pending.size === 0) {
    finish({ ok: false, value: 'Скрипт ждёт результат, который никогда не придёт' });
  }
}

port.on('message', (msg: { id: number; ok: boolean; text: string }) => {
  const deferred = pending.get(msg.id);
  if (!deferred || finished) return;
  pending.delete(msg.id);
  try {
    const handle = msg.ok ? vm.newString(msg.text) : vm.newError(msg.text);
    if (msg.ok) deferred.resolve(handle);
    else deferred.reject(handle);
    handle.dispose();
    step();
  } catch (e) {
    finish({ ok: false, value: describe(e) });
  }
});

try {
  for (const [source, name] of [[prelude, 'prelude.js'], [program, 'script.js']]) {
    const result = run(() => vm.evalCode(source, name));
    if (result.error) {
      const message = describe(vm.dump(result.error));
      result.error.dispose();
      finish({ ok: false, value: message });
      break;
    }
    if (name === 'script.js') main = result.value;
    else result.value.dispose();
  }
  step();
} catch (e) {
  finish({ ok: false, value: describe(e) });
}
