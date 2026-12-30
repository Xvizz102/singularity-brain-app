import { Worker } from 'node:worker_threads';

export interface ScriptHost {
  /** Доступные обёртки: сервер -> имена инструментов. */
  tools: Record<string, string[]>;
  /** Нужно ли подтверждение человека. Решает приложение, а не скрипт и не сервер. */
  needsApproval(server: string, tool: string): boolean;
  approve(server: string, tool: string, args: unknown, signal: AbortSignal): Promise<boolean>;
  call(server: string, tool: string, args: unknown, signal: AbortSignal): Promise<{ text: string; isError?: boolean }>;
}

export interface Limits {
  memoryBytes: number; cpuMs: number; wallMs: number; maxCalls: number; maxOutputChars: number; maxLogChars: number;
}

export const DEFAULT_LIMITS: Limits = {
  memoryBytes: 32 * 1024 * 1024, cpuMs: 2000, wallMs: 30_000, maxCalls: 50, maxOutputChars: 8000, maxLogChars: 2000,
};

export interface ScriptResult { ok: boolean; output: string; logs: string; calls: number; truncated: boolean }

export function runScript(
  workerPath: string | URL,
  code: string,
  params: unknown,
  host: ScriptHost,
  options: { limits?: Partial<Limits>; signal?: AbortSignal } = {},
): Promise<ScriptResult> {
  const limits = { ...DEFAULT_LIMITS, ...options.limits };
  if (code.length > 20_000) {
    return Promise.resolve({ ok: false, output: 'Скрипт длиннее 20 000 символов', logs: '', calls: 0, truncated: false });
  }
  return new Promise((resolve) => {
    const worker = new Worker(workerPath, {
      workerData: { code, params, tools: host.tools, limits },
      env: {},
      resourceLimits: { maxOldGenerationSizeMb: 128 },
    });
    const abort = new AbortController();
    let calls = 0;
    let done = false;
    let timer: NodeJS.Timeout | undefined;
    let waitingHuman = 0;
    let remaining = limits.wallMs;
    let armedAt = 0;
    // Подтверждения показываются по одному.
    let approvals: Promise<unknown> = Promise.resolve();

    const finish = (ok: boolean, output: string, logs = '') => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      abort.abort();
      options.signal?.removeEventListener('abort', onAbort);
      void worker.terminate();
      const truncated = output.length > limits.maxOutputChars;
      resolve({
        ok,
        output: truncated ? output.slice(0, limits.maxOutputChars) + '\n…обрезано по лимиту' : output,
        logs,
        calls,
        truncated,
      });
    };
    const arm = () => {
      armedAt = Date.now();
      timer = setTimeout(() => finish(false, 'Скрипт не уложился в лимит времени'), remaining);
    };
    const pause = () => {
      clearTimeout(timer);
      remaining = Math.max(0, remaining - (Date.now() - armedAt));
    };
    const onAbort = () => finish(false, 'Выполнение остановлено');

    async function handle(msg: { id: number; server: string; tool: string; args: string }) {
      const reply = (ok: boolean, text: string) => { if (!done) worker.postMessage({ id: msg.id, ok, text }); };
      try {
        const { server, tool } = msg;
        if (!Object.hasOwn(host.tools, server) || !host.tools[server].includes(tool)) {
          return reply(false, `Инструмент ${server}.${tool} недоступен`);
        }
        const args: unknown = JSON.parse(msg.args);
        if (host.needsApproval(server, tool)) {
          const ask = approvals.then(async () => {
            if (done) return false;
            if (waitingHuman++ === 0) pause();
            try {
              return await host.approve(server, tool, args, abort.signal);
            } finally {
              if (--waitingHuman === 0 && !done) arm();
            }
          });
          approvals = ask.catch(() => false);
          const allowed = await ask;
          if (done) return;
          if (!allowed) return reply(false, `Человек не разрешил вызов ${server}.${tool}`);
        }
        calls++;
        const result = await host.call(server, tool, args, abort.signal);
        reply(!result.isError, result.text.slice(0, 1_000_000));
      } catch (e) {
        reply(false, (e as Error).message);
      }
    }

    worker.on('message', (msg) => {
      if (done) return;
      if (msg.type === 'call') void handle(msg);
      else finish(msg.ok, msg.value, msg.logs);
    });
    worker.on('error', (e) => finish(false, `Ошибка песочницы: ${e.message}`));
    worker.on('exit', () => finish(false, 'Песочница завершилась без результата (не хватило памяти?)'));
    if (options.signal?.aborted) return onAbort();
    options.signal?.addEventListener('abort', onAbort);
    arm();
  });
}
