/** Файлы папки проекта. Ни один путь не выходит за неё: ни через «..», ни через ссылки. */
import { lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { randomUUID } from 'node:crypto';

const MAX_FILE = 1_000_000;
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;
const SKIP = new Set(['node_modules', '.git']);

export const within = (root: string, target: string): boolean => {
  const rel = relative(root, target);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
};

const real = (path: string): string => {
  try { return realpathSync.native(path); } catch { return path; }
};

/**
 * Разбирает путь, присланный моделью. Правила Windows действуют на любой системе,
 * чтобы поведение не зависело от того, где запущено приложение.
 */
export function resolveInside(root: string, path: unknown, protectedDirs: string[] = [], write = false): string {
  if (typeof path !== 'string' || path.includes('\0')) throw new Error('Bad path');
  const normal = path.replace(/\\/g, '/');
  if (normal.startsWith('/') || /^[a-z]:/i.test(normal)) throw new Error('Path must be relative to the project folder');
  const parts = normal.split('/').filter((p) => p && p !== '.');
  for (const p of parts) {
    // «..», потоки NTFS, имена устройств и хвостовые точки и пробелы, которые Windows отбрасывает.
    if (p === '..' || p.includes(':') || /[. ]$/.test(p) || RESERVED.test(p)) throw new Error(`Forbidden name in path: ${p}`);
  }
  const base = realpathSync.native(root);
  let current = base;
  for (let i = 0; i < parts.length; i++) {
    const next = join(current, parts[i]);
    let link: boolean;
    try {
      link = lstatSync(next).isSymbolicLink();
    } catch {
      current = join(current, ...parts.slice(i));
      break;
    }
    // Висячая ссылка роняет realpath: записать «сквозь неё» наружу нельзя.
    try {
      current = realpathSync.native(next);
    } catch {
      throw new Error(link ? 'Dangling link' : 'Path is not accessible');
    }
    if (!within(base, current)) throw new Error('Path leaves the project folder');
  }
  if (!within(base, current)) throw new Error('Path leaves the project folder');
  if (protectedDirs.some((d) => within(real(d), current))) throw new Error('This is an app folder');
  // Из .git запускаются хуки, поэтому агенты туда не пишут.
  if (write && relative(base, current).split(sep).some((p) => /^(\.git|git~\d+)$/i.test(p))) throw new Error('Writing into .git is forbidden');
  return current;
}

/** Текст файла или null, если его нет. Двоичные и огромные файлы не читаются. */
export function readText(path: string): string | null {
  let size: number;
  try {
    const info = statSync(path);
    if (!info.isFile()) throw new Error('Not a file');
    size = info.size;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw e;
  }
  if (size > MAX_FILE) throw new Error('File is over 1 MB');
  const bytes = readFileSync(path);
  if (bytes.includes(0)) throw new Error('Binary file');
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new Error('File is not UTF-8');
  }
}

/** Через временный файл: ссылка на месте цели заменяется, а не перезаписывает то, куда ведёт. */
export function writeText(path: string, text: string): void {
  if (text.length > MAX_FILE) throw new Error('Content is too large');
  mkdirSync(dirname(path), { recursive: true });
  let mode = 0o644;
  try { mode = statSync(path).mode & 0o777; } catch { /* новый файл */ }
  const tmp = `${path}.${randomUUID().slice(0, 8)}.tmp`;
  writeFileSync(tmp, text, { mode, flag: 'wx' });
  try {
    renameSync(tmp, path);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw e;
  }
}

/** Все файлы под dir, без node_modules, .git и переходов по ссылкам. */
export function walk(root: string, dir: string, max = 2000): { files: string[]; cut: boolean } {
  const files: string[] = [];
  const base = realpathSync.native(root);
  const queue = [dir];
  while (queue.length) {
    const at = queue.shift()!;
    let entries;
    // Одна закрытая подпапка не должна ронять весь обход.
    try { entries = readdirSync(at, { withFileTypes: true }); } catch (e) { if (at === dir) throw e; continue; }
    for (const entry of entries) {
      if (entry.isDirectory() && !SKIP.has(entry.name)) queue.push(join(at, entry.name));
      else if (entry.isFile()) {
        if (files.length >= max) return { files, cut: true };
        files.push(relative(base, join(at, entry.name)).split(sep).join('/'));
      }
    }
  }
  return { files, cut: false };
}
