import { describe, expect, it, vi } from 'vitest';
import { isNewer, updateMode, Updater, type Installer, type UpdaterOptions } from '../src/main/updater';

function fake() {
  const listeners = new Map<string, (value: unknown) => void>();
  const installer = {
    autoDownload: false, autoInstallOnAppQuit: false, allowDowngrade: true,
    on: (event: string, listener: (value: unknown) => void) => listeners.set(event, listener),
    checkForUpdates: vi.fn(async () => {}),
    quitAndInstall: vi.fn(),
  } satisfies Installer;
  return { installer, emit: (event: string, value?: unknown) => listeners.get(event)!(value) };
}
const make = (over: Partial<UpdaterOptions> = {}) =>
  new Updater({ version: '0.1.0', mode: 'self', auto: true, isBusy: () => false, onChange: () => {}, ...over });

describe('обновления', () => {
  it('выбирает режим по платформе', () => {
    expect(updateMode(false, 'win32', undefined)).toBe('off');
    expect(updateMode(true, 'win32', undefined)).toBe('self');
    expect(updateMode(true, 'linux', '/a.AppImage')).toBe('self');
    expect(updateMode(true, 'linux', undefined)).toBe('off');
    expect(updateMode(true, 'darwin', undefined)).toBe('link');
  });

  it('не перезапускает посреди ответа и без скачанного обновления', () => {
    const { installer, emit } = fake();
    let busy = true;
    const updater = make({ installer, isBusy: () => busy });
    updater.install();
    emit('update-downloaded', { version: '0.2.0' });
    updater.install();
    expect(installer.quitAndInstall).not.toHaveBeenCalled();
    busy = false;
    updater.install();
    expect(installer.quitAndInstall).toHaveBeenCalledOnce();
    expect(installer.allowDowngrade).toBe(false);
  });

  it('ошибка сети не теряет скачанное обновление и не роняет проверку', async () => {
    const { installer, emit } = fake();
    installer.checkForUpdates.mockRejectedValue(new Error('offline'));
    const updater = make({ installer });
    expect((await updater.check()).status).toBe('error');
    emit('update-downloaded', { version: '0.2.0' });
    emit('error', new Error('offline'));
    expect(updater.state().status).toBe('ready');
  });

  it('выключатель отменяет установку при выходе', () => {
    const { installer } = fake();
    const updater = make({ installer });
    expect(installer.autoInstallOnAppQuit).toBe(true);
    updater.setAuto(false);
    expect(installer.autoInstallOnAppQuit).toBe(false);
    updater.stop();
  });

  it('на macOS даёт ссылку только на номер версии', async () => {
    const reply = (tag: string) => (async () => new Response(JSON.stringify({ tag_name: tag }))) as typeof fetch;
    const found = await make({ mode: 'link', fetch: reply('v0.2.0') }).check();
    expect(found).toMatchObject({ status: 'available', url: 'https://github.com/Xvizz102/singularity-brain-app/releases/tag/v0.2.0' });
    expect((await make({ mode: 'link', fetch: reply('v9.0.0/../../evil') }).check()).status).toBe('current');
    expect(isNewer('v0.1.0', '0.1.0')).toBe(false);
    expect(isNewer('0.10.0', '0.9.9')).toBe(true);
  });
});
