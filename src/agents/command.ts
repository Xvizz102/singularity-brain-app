/** Команда в папке проекта. Запускается только после подтверждения: это решает вызывающий. */
import { spawn } from 'node:child_process';

const SECRET = /(_|^)(API_?KEY|KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIALS?)($|_)/i;
const MAX_OUTPUT = 20_000;

export function runCommand(command: string, cwd: string, timeoutMs: number, signal: AbortSignal): Promise<{ code: number | null; output: string }> {
  signal.throwIfAborted();
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !SECRET.test(name)));
  return new Promise((resolve, reject) => {
    const windows = process.platform === 'win32';
    // На Unix своя группа процессов: остановка убивает всё дерево.
    // На Unix своя группа процессов: остановка убивает всё дерево.
    const options = { cwd, detached: !windows, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] as ['ignore', 'pipe', 'pipe'] };
    // cmd пишет в кодировке OEM и запоминает её на всю строку, поэтому после chcp нужен новый cmd.
    // Команда идёт через переменную с отложенной подстановкой: внешний cmd её кавычки и & не разбирает.
    const child = windows
      ? spawn(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/v:on', '/c', '"chcp 65001 >nul & cmd /d /s /c "!SB_COMMAND!""'],
        { ...options, env: { ...env, SB_COMMAND: command }, windowsVerbatimArguments: true })
      : spawn(command, { ...options, env, shell: true });
    let output = '';
    let note = '';
    // setEncoding не разрывает букву на границе порций.
    const add = (d: string) => { output = (output + d).slice(-MAX_OUTPUT); };
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', add);
    child.stderr.on('data', add);
    const kill = () => {
      if (!child.pid) return;
      if (windows) spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true });
      else try { process.kill(-child.pid, 'SIGKILL'); } catch { /* уже завершилась */ }
    };
    const timer = setTimeout(() => { note = `\n[killed after ${timeoutMs / 1000}s timeout]`; kill(); }, timeoutMs);
    signal.addEventListener('abort', kill, { once: true });
    const done = () => { clearTimeout(timer); signal.removeEventListener('abort', kill); };
    child.on('error', (e) => { done(); reject(e); });
    // Потомок, ушедший из группы, держит вывод открытым: через секунду после выхода перестаём его ждать.
    child.on('exit', () => setTimeout(() => { child.stdout.destroy(); child.stderr.destroy(); }, 1000).unref());
    child.on('close', (code) => { done(); resolve({ code, output: output + note }); });
  });
}
