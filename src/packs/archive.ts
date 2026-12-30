import { inflateRawSync, createGunzip } from 'node:zlib';
import { Readable } from 'node:stream';

export interface Limits { compressed: number; total: number; files: number; file: number; kept: number; ratio: number }
export const LIMITS: Limits = { compressed: 600e6, total: 3e9, files: 60_000, file: 4e6, kept: 300e6, ratio: 120 };

export interface Entry { path: string; size: number; data?: Buffer }
export interface Unpacked { entries: Entry[]; skippedLinks: string[]; total: number }

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

/** Путь из архива либо безопасный относительный, либо весь архив отклоняется. */
export function safePath(raw: string): string {
  const parts = raw.split('/').filter((p) => p !== '' && p !== '.');
  const bad = !parts.length || raw.startsWith('/') || raw.includes('\\') || /[\0-\x1f]/.test(raw) || raw.length > 1000 ||
    parts.some((p) => p === '..' || p.includes(':') || /[. ]$/.test(p) || WINDOWS_RESERVED.test(p) || p.toLowerCase() === '.git');
  if (bad) throw new Error(`Опасный путь в архиве: ${JSON.stringify(raw.slice(0, 200))}`);
  return parts.join('/');
}

const octal = (b: Buffer): number => {
  if (b[0] & 0x80) throw new Error('Слишком большой файл в архиве');
  const n = parseInt(b.toString('ascii').replace(/\0.*$/, '').trim() || '0', 8);
  if (!Number.isFinite(n) || n < 0) throw new Error('Повреждённый tar');
  return n;
};
const cstr = (b: Buffer): string => { const end = b.indexOf(0); return b.toString('utf8', 0, end < 0 ? b.length : end); };

/** Последовательное чтение: в памяти остаётся только то, что просит keep. */
class Reader {
  private chunks: Buffer[] = [];
  private length = 0;
  total = 0;
  private it: AsyncIterator<Buffer>;
  constructor(source: AsyncIterable<Buffer>, private max: number) { this.it = source[Symbol.asyncIterator](); }

  private async more(): Promise<boolean> {
    const next = await this.it.next();
    if (next.done) return false;
    this.total += next.value.length;
    if (this.total > this.max) throw new Error('Архив распаковывается в слишком большой объём');
    this.chunks.push(next.value);
    this.length += next.value.length;
    return true;
  }

  async take(n: number, keep = true): Promise<Buffer | null> {
    const out: Buffer[] = [];
    let left = n;
    while (left > 0) {
      if (!this.length && !(await this.more())) return null;
      const head = this.chunks[0];
      const part = head.subarray(0, left);
      if (keep) out.push(part);
      left -= part.length;
      this.length -= part.length;
      if (part.length === head.length) this.chunks.shift();
      else this.chunks[0] = head.subarray(part.length);
    }
    return Buffer.concat(out);
  }
}

const paxPath = (data: Buffer): string | undefined => {
  let found: string | undefined;
  for (let at = 0; at < data.length; ) {
    const space = data.indexOf(32, at);
    const len = Number(data.toString('ascii', at, space));
    if (space < 0 || !Number.isInteger(len) || len <= 0) break;
    const record = data.toString('utf8', space + 1, at + len - 1);
    if (record.startsWith('path=')) found = record.slice(5);
    at += len;
  }
  return found;
};

/** tar.gz от GitHub. Ссылки не создаются никогда: они только перечисляются. */
export async function untar(gz: Buffer, keep: (path: string, size: number) => boolean, limits: Limits = LIMITS): Promise<Unpacked> {
  if (gz.length > limits.compressed) throw new Error('Архив слишком большой');
  const max = Math.min(limits.total, Math.max(20e6, gz.length * limits.ratio));
  const stream = Readable.from([gz]).pipe(createGunzip());
  const reader = new Reader(stream as AsyncIterable<Buffer>, max);
  const entries: Entry[] = [];
  const skippedLinks: string[] = [];
  let kept = 0;
  let longName: string | undefined;
  try {
    for (;;) {
      const header = await reader.take(512);
      if (!header) throw new Error('Архив оборван');
      if (header.every((b) => b === 0)) break;
      const size = octal(header.subarray(124, 136));
      const type = String.fromCharCode(header[156] || 48);
      const padded = Math.ceil(size / 512) * 512;
      if ('xgLK'.includes(type)) {
        if (size > 1e6) throw new Error('Слишком большой служебный блок tar');
        const data = (await reader.take(padded))?.subarray(0, size);
        if (!data) throw new Error('Архив оборван');
        if (type === 'x') longName = paxPath(data) ?? longName;
        if (type === 'L') longName = cstr(data);
        continue;
      }
      const prefix = header.toString('ascii', 257, 262) === 'ustar' ? cstr(header.subarray(345, 500)) : '';
      const name = longName ?? (prefix ? `${prefix}/` : '') + cstr(header.subarray(0, 100));
      longName = undefined;
      let data: Buffer | undefined;
      if (type === '0') {
        const path = safePath(name);
        if (entries.length >= limits.files) throw new Error('В архиве слишком много файлов');
        const wanted = size <= limits.file && keep(path, size);
        const body = await reader.take(padded, wanted);
        if (!body) throw new Error('Архив оборван');
        if (wanted) {
          data = Buffer.from(body.subarray(0, size));
          if ((kept += size) > limits.kept) throw new Error('Слишком много текста в архиве');
        }
        entries.push({ path, size, data });
      } else {
        if (type === '1' || type === '2') skippedLinks.push(safePath(name));
        else if (type !== '5') throw new Error(`Недопустимый тип записи в архиве: ${type}`);
        if (!(await reader.take(padded, false))) throw new Error('Архив оборван');
      }
    }
  } finally {
    stream.destroy();
  }
  return { entries, skippedLinks, total: reader.total };
}

/** zip (Godot Asset Library отдаёт его). Без zip64 и шифрования. */
export function unzip(zip: Buffer, keep: (path: string) => boolean, limits: Limits = LIMITS): Unpacked {
  if (zip.length > limits.compressed) throw new Error('Архив слишком большой');
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('Это не zip');
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  if (count === 0xffff || count > limits.files) throw new Error('В архиве слишком много файлов');
  const entries: Entry[] = [];
  const skippedLinks: string[] = [];
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (zip.readUInt32LE(at) !== 0x02014b50) throw new Error('Повреждённый zip');
    const flags = zip.readUInt16LE(at + 8);
    const method = zip.readUInt16LE(at + 10);
    const packed = zip.readUInt32LE(at + 20);
    const size = zip.readUInt32LE(at + 24);
    const nameLength = zip.readUInt16LE(at + 28);
    const mode = zip.readUInt32LE(at + 38) >>> 16;
    const local = zip.readUInt32LE(at + 42);
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength);
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
    if (name.endsWith('/')) continue;
    const path = safePath(name);
    if ((mode & 0o170000) === 0o120000) { skippedLinks.push(path); continue; }
    if (flags & 1) throw new Error('Зашифрованный архив');
    total += size;
    if (total > limits.total || size > packed * limits.ratio + 1e6) throw new Error('Архив похож на распаковочную бомбу');
    let data: Buffer | undefined;
    if (keep(path)) {
      if (size > limits.kept || zip.readUInt32LE(local) !== 0x04034b50) throw new Error('Повреждённый или слишком большой файл в zip');
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const raw = zip.subarray(start, start + packed);
      if (method === 0) data = Buffer.from(raw);
      else if (method === 8) data = inflateRawSync(raw, { maxOutputLength: Math.max(size, 1) });
      else throw new Error('Неизвестное сжатие в zip');
      if (data.length !== size) throw new Error('Размер файла в zip не сходится');
    }
    entries.push({ path, size, data });
  }
  return { entries, skippedLinks, total };
}
