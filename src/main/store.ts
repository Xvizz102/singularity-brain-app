import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { safeStorage } from 'electron';

export function readJson<T>(path: string, fallback: T): T {
  try { return JSON.parse(readFileSync(path, 'utf8')) as T; } catch { return fallback; }
}

export function writeJson(path: string, data: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2), { mode: 0o600 });
}

/** Ключи шифруются средствами ОС. Если шифрования нет, они живут только до закрытия приложения. */
export class Secrets {
  private memory = new Map<string, string>();
  constructor(private path: string) {}

  get persistent(): boolean {
    return safeStorage.isEncryptionAvailable() &&
      (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text');
  }

  set(name: string, value: string): void {
    const data = readJson<Record<string, string>>(this.path, {});
    delete data[name];
    this.memory.delete(name);
    if (value && this.persistent) data[name] = safeStorage.encryptString(value).toString('base64');
    else if (value) this.memory.set(name, value);
    writeJson(this.path, data);
  }

  get(name: string): string | undefined {
    const fromMemory = this.memory.get(name);
    if (fromMemory) return fromMemory;
    const stored = readJson<Record<string, string>>(this.path, {})[name];
    if (!stored) return undefined;
    try { return safeStorage.decryptString(Buffer.from(stored, 'base64')); } catch { return undefined; }
  }
}
