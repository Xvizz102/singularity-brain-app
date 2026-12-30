/** Обновления из GitHub Releases. Токена нет, поэтому работает только с открытым репозиторием. */
import type { UpdateState } from '../shared/types';

export const REPOSITORY = 'Xvizz102/singularity-brain-app';
const CHECK_EVERY_MS = 4 * 60 * 60 * 1000;
const FIRST_CHECK_MS = 10_000;

/** Часть autoUpdater из electron-updater, которой мы пользуемся. */
export interface Installer {
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  allowDowngrade: boolean;
  on(event: string, listener: (value: any) => void): unknown;
  checkForUpdates(): Promise<unknown>;
  quitAndInstall(isSilent?: boolean, isForceRunAfter?: boolean): void;
}

/** self: обновляется сам (Windows, AppImage). link: только ссылка (macOS без подписи). off: сборка из исходников и т. п. */
export type UpdateMode = 'self' | 'link' | 'off';

export const updateMode = (packaged: boolean, platform: NodeJS.Platform, appImage: string | undefined): UpdateMode => {
  if (!packaged) return 'off';
  if (platform === 'win32' || (platform === 'linux' && appImage)) return 'self';
  return platform === 'darwin' ? 'link' : 'off';
};

export function isNewer(candidate: string, current: string): boolean {
  const parse = (v: string) => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v)?.slice(1).map(Number);
  const a = parse(candidate);
  const b = parse(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

export interface UpdaterOptions {
  version: string;
  mode: UpdateMode;
  auto: boolean;
  installer?: Installer;
  isBusy(): boolean;
  onChange(state: UpdateState): void;
  fetch?: typeof fetch;
}

export class Updater {
  private current: Omit<UpdateState, 'version' | 'auto' | 'busy'>;
  private auto: boolean;
  private timers: NodeJS.Timeout[] = [];

  constructor(private o: UpdaterOptions) {
    this.auto = o.auto;
    this.current = { status: o.mode === 'off' ? 'disabled' : 'idle' };
    const installer = o.installer;
    if (o.mode !== 'self' || !installer) return;
    installer.autoDownload = true;
    installer.allowDowngrade = false;
    installer.autoInstallOnAppQuit = o.auto;
    installer.on('update-available', (info) => this.set({ status: 'downloading', newVersion: info.version, percent: 0 }));
    installer.on('download-progress', (progress) => this.set({ ...this.current, status: 'downloading', percent: Math.round(progress.percent) }));
    installer.on('update-downloaded', (info) => this.set({ status: 'ready', newVersion: info.version }));
    installer.on('update-not-available', () => this.set({ status: 'current' }));
    installer.on('error', () => this.fail());
  }

  state(): UpdateState {
    return { version: this.o.version, auto: this.auto, busy: this.o.isBusy(), ...this.current };
  }

  /** Сообщить странице, что изменилась занятость чата. */
  refresh(): void { this.o.onChange(this.state()); }

  private set(next: Updater['current']): void {
    this.current = next;
    this.refresh();
  }

  private fail(): void {
    // Скачанное обновление остаётся готовым, даже если следующая проверка не удалась.
    if (this.current.status !== 'ready') this.set({ status: 'error', message: 'Не удалось проверить или скачать обновление. Проверьте сеть.' });
  }

  async check(): Promise<UpdateState> {
    const { status } = this.current;
    if (status === 'disabled' || status === 'checking' || status === 'downloading' || status === 'ready') return this.state();
    this.set({ status: 'checking' });
    try {
      if (this.o.mode === 'self') await this.o.installer!.checkForUpdates();
      else await this.checkLink();
    } catch {
      this.fail();
    }
    return this.state();
  }

  private async checkLink(): Promise<void> {
    const response = await (this.o.fetch ?? fetch)(`https://api.github.com/repos/${REPOSITORY}/releases/latest`, {
      headers: { accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(String(response.status));
    const { tag_name: tag } = (await response.json()) as { tag_name?: string };
    if (!tag || !isNewer(tag, this.o.version)) return this.set({ status: 'current' });
    // Адрес собирается из проверенного номера, а не берётся из ответа.
    this.set({ status: 'available', newVersion: tag.replace(/^v/, ''), url: `https://github.com/${REPOSITORY}/releases/tag/${tag}` });
  }

  start(): void {
    this.stop();
    if (!this.auto || this.o.mode === 'off') return;
    this.timers = [setTimeout(() => void this.check(), FIRST_CHECK_MS), setInterval(() => void this.check(), CHECK_EVERY_MS)];
  }

  stop(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  setAuto(value: boolean): UpdateState {
    this.auto = value;
    if (this.o.installer) this.o.installer.autoInstallOnAppQuit = value;
    this.start();
    this.refresh();
    return this.state();
  }

  /** Перезапуск только по кнопке и только когда ни один ответ не идёт. */
  install(): void {
    if (this.current.status !== 'ready' || this.o.isBusy()) return;
    this.o.installer?.quitAndInstall(true, true);
  }
}
