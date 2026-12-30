import { app, BrowserWindow, dialog, ipcMain, session, shell, type IpcMainInvokeEvent } from 'electron';
import electronUpdater from 'electron-updater';
import { readFileSync, watchFile } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { z } from 'zod';
import { KnowledgeStore, overlayKey } from '../knowledge/store';
import { KNOWLEDGE_EVENT, type KnowledgeEvent } from '../shared/knowledge-ipc';
import { registerKnowledgeIpc } from './knowledge-ipc';
import { ChatHistory } from '../chat/history';
import { ChatService } from '../chat/session';
import { errorKind, NO_KEY } from '../chat/errors';
import type { Provider } from '../chat/types';
import { anthropicProvider } from '../chat/providers/anthropic';
import { claudeCodeProvider } from '../chat/providers/claude-code';
import { geminiProvider } from '../chat/providers/gemini';
import { ollamaProvider } from '../chat/providers/ollama';
import { openaiProvider } from '../chat/providers/openai';
import { openrouterProvider } from '../chat/providers/openrouter';
import { McpHub, serverConfigSchema, type McpSecrets } from '../mcp/hub';
import { ScriptStore } from '../scripts/store';
import { preview } from '../shared/preview';
import { activityPath, overlayDir, scriptsDir, sharedConfigPath } from '../shared/paths';
import type { AppConfig, KeyedProvider, ProviderId } from '../shared/types';
import { Toolbox, type Approve } from '../tools/toolbox';
import { readJson, Secrets, writeJson } from './store';
import { updateMode, Updater } from './updater';

const here = fileURLToPath(new URL('.', import.meta.url));
const rendererFile = join(here, '../renderer/index.html');
const devUrl = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL;
const bundled = (name: string) => (app.isPackaged ? join(process.resourcesPath, name) : join(app.getAppPath(), name));
const workerPath = () => (app.isPackaged ? join(process.resourcesPath, 'mcp/sandbox-worker.mjs') : bundled('dist-mcp/sandbox-worker.mjs'));

const KEYED = ['anthropic', 'openai', 'gemini', 'openrouter'] as const;
const providerId = z.enum(['claude-code', ...KEYED, 'ollama']);
const uuid = z.string().regex(/^[0-9a-f-]{36}$/);

let window: BrowserWindow | undefined;
let knowledge: KnowledgeStore;

function main(): void {
  const data = app.getPath('userData');
  const secrets = new Secrets(join(data, 'keys.json'));
  const configPath = join(data, 'config.json');
  const config: AppConfig = readJson<AppConfig>(configPath, { allowExternalScripts: false, mcpServers: [] });
  const history = new ChatHistory(join(data, 'chats'));
  const hub = new McpHub();
  const store = new ScriptStore(scriptsDir());
  const chosenDir = () => process.env.SINGULARITY_KNOWLEDGE || config.knowledgeDir;
  const loadStore = () =>
    new KnowledgeStore(chosenDir() || bundled('knowledge'), overlayDir(overlayKey(chosenDir())), Boolean(chosenDir()));
  const graphState = () => ({ graph: knowledge.base().graph(), errors: knowledge.base().errors });
  knowledge = loadStore();

  const saveConfig = () => {
    writeJson(configPath, config);
    writeJson(sharedConfigPath(), config);
  };
  const mcpSecrets = (name: string): McpSecrets => JSON.parse(secrets.get(`mcp:${name}`) ?? '{}');
  const connectServers = () => Promise.all(config.mcpServers.map((s) => hub.connect(s, mcpSecrets(s.name))));
  saveConfig();
  void connectServers();

  // Подтверждение показывает главный процесс: страница не может ни подделать его, ни нажать за человека.
  const knowledgeChanged = (event: KnowledgeEvent) => window?.webContents.send(KNOWLEDGE_EVENT, event);
  const approve: Approve = async (server, tool, args, signal) => {
    if (!window || signal.aborted) return false;
    const shown = preview(JSON.stringify(args, null, 2) ?? '');
    const { response } = await dialog.showMessageBox(window, {
      type: 'warning',
      title: 'Разрешить вызов инструмента?',
      message: `Скрипт хочет вызвать «${preview(tool, 200)}» на сервере «${server}»`,
      detail: `Вызов может изменить данные или отправить их наружу.\n\nАргументы:\n${shown}`,
      buttons: ['Не разрешать', 'Разрешить один раз', 'Всегда разрешать этот инструмент'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
      signal,
    });
    if (signal.aborted || response === 0) return false;
    if (response === 2) {
      hub.allow(server, tool);
      const entry = config.mcpServers.find((s) => s.name === server);
      if (entry && !entry.allowed.includes(tool)) entry.allowed.push(tool);
      saveConfig();
    }
    return true;
  };

  const toolbox = () => new Toolbox({
    base: () => knowledge.base(),
    propose: (args) => {
      const proposal = knowledge.propose(args, 'chat');
      knowledgeChanged({ noteIds: [], proposals: knowledge.proposals().length });
      return proposal;
    },
    store, workerPath: workerPath(), external: hub, scripts: true, canSave: true, approve });

  const provider = (id: ProviderId): Provider => {
    if (id === 'claude-code') return claudeCodeProvider();
    if (id === 'ollama') return ollamaProvider();
    const key = secrets.get(id);
    if (!key) throw new Error(NO_KEY);
    return { anthropic: anthropicProvider, openai: openaiProvider, gemini: geminiProvider, openrouter: openrouterProvider }[id](key);
  };

  const chats = new ChatService(history, provider, toolbox, (event) => window?.webContents.send('chat:event', event));

  let answering = 0;
  const mode = updateMode(app.isPackaged, process.platform, process.env.APPIMAGE);
  const updater = new Updater({
    version: app.getVersion(),
    mode,
    auto: config.autoUpdate !== false,
    installer: mode === 'self' ? electronUpdater.autoUpdater : undefined,
    isBusy: () => answering > 0,
    onChange: (state) => window?.webContents.send('update:state', state),
  });
  updater.start();

  const appUrl = devUrl ?? pathToFileURL(rendererFile).href;
  const handle = <S extends z.ZodType>(channel: string, schema: S, fn: (input: z.infer<S>) => unknown) => {
    ipcMain.handle(channel, (event: IpcMainInvokeEvent, input: unknown) => {
      const url = event.senderFrame?.url ?? '';
      if (event.sender !== window?.webContents || !url.startsWith(appUrl)) throw new Error('Чужой отправитель');
      return fn(schema.parse(input));
    });
  };

  const settings = () => ({
    keys: Object.fromEntries(KEYED.map((k) => [k, Boolean(secrets.get(k))])) as Record<KeyedProvider, boolean>,
    persistentKeys: secrets.persistent,
    knowledgeDir: config.knowledgeDir,
    allowExternalScripts: config.allowExternalScripts,
    mcpServers: config.mcpServers.map((s) => ({ ...s, tools: hub.specs()[s.name]?.length ?? 0, error: hub.errors.get(s.name) })),
  });

  handle('graph:get', z.undefined(), graphState);
  handle('graph:reload', z.undefined(), () => {
    knowledge = loadStore();
    return graphState();
  });
  // Путь приходит только из системного диалога: страница не может подставить свой.
  handle('knowledge:choose', z.boolean(), async (builtIn) => {
    if (!builtIn) {
      const { canceled, filePaths } = await dialog.showOpenDialog(window!, {
        title: 'Выберите папку базы', buttonLabel: 'Выбрать папку', properties: ['openDirectory'],
      });
      if (canceled || !filePaths[0]) return null;
      config.knowledgeDir = filePaths[0];
    } else {
      delete config.knowledgeDir;
    }
    saveConfig();
    knowledge = loadStore();
    return { ...graphState(), knowledgeDir: config.knowledgeDir };
  });
  // Человеку отдаётся русский текст.
  handle('note:get', z.string(), (id) => {
    const note = knowledge.base().get(id);
    return note ? { ...note, ...note.ru } : null;
  });
  handle('note:search', z.string().max(500), (q) => knowledge.base().search(q, { lang: 'ru' }));
  registerKnowledgeIpc(handle, { store: () => knowledge, provider, providerId, changed: knowledgeChanged });
  // Предложения от внешнего MCP-агента появляются на диске: сообщаем странице.
  let proposalsSeen = knowledge.proposals().length;
  const proposalsTimer = setInterval(() => {
    const count = knowledge.proposals().length;
    if (count !== proposalsSeen) knowledgeChanged({ noteIds: [], proposals: (proposalsSeen = count) });
  }, 3000);
  app.on('will-quit', () => clearInterval(proposalsTimer));
  handle('chat:list', z.undefined(), () => history.list());
  handle('chat:new', z.undefined(), () => history.create());
  handle('chat:open', uuid, (id) => history.get(id) ?? null);
  handle('chat:delete', uuid, (id) => { chats.discard(id); history.remove(id); });
  handle('chat:stop', uuid, (id) => chats.stop(id));
  handle(
    'chat:send',
    z.object({ chatId: uuid, text: z.string().min(1).max(100_000), provider: providerId, model: z.string().min(1).max(200) }),
    async (request) => {
      answering++;
      updater.refresh();
      try {
        await chats.send(request);
      } finally {
        answering--;
        updater.refresh();
      }
    },
  );
  handle('models:list', providerId, async (id) => {
    try {
      return { models: await provider(id).listModels() };
    } catch (e) {
      return { models: [], error: (e as Error).message.slice(0, 300), kind: errorKind(id, e) };
    }
  });
  handle('update:state', z.undefined(), () => updater.state());
  handle('update:check', z.undefined(), () => updater.check());
  handle('update:install', z.undefined(), () => updater.install());
  handle('update:auto', z.boolean(), (value) => {
    config.autoUpdate = value;
    saveConfig();
    return updater.setAuto(value);
  });
  handle('settings:get', z.undefined(), settings);
  handle('settings:key', z.object({ provider: z.enum(KEYED), key: z.string().max(500) }), ({ provider: p, key }) => {
    secrets.set(p, key.trim());
    return settings();
  });
  handle('settings:external', z.boolean(), async (value) => {
    if (value) {
      const { response } = await dialog.showMessageBox(window!, {
        type: 'warning',
        message: 'Разрешить внешним агентам запускать скрипты?',
        detail: 'Агенты, подключённые к MCP-серверу базы, смогут выполнять скрипты в песочнице. Инструменты, требующие подтверждения, им недоступны. Те, что вы разрешили всегда, они смогут вызывать.',
        buttons: ['Не разрешать', 'Разрешить скрипты'],
        defaultId: 0,
        cancelId: 0,
      });
      if (response !== 1) return settings();
    }
    config.allowExternalScripts = value;
    saveConfig();
    return settings();
  });
  handle(
    'settings:addServer',
    z.object({ server: serverConfigSchema, secrets: z.record(z.string(), z.string()) }),
    async ({ server, secrets: values }) => {
      const names = Object.keys(values);
      const extra = names.length ? `\n\nПеременные или заголовки: ${preview(names.join(', '), 500)}` : '';
      // Команда stdio запускается с правами пользователя, поэтому её подтверждает человек.
      const { response } = await dialog.showMessageBox(window!, {
        type: 'warning',
        message: `Подключить MCP-сервер «${server.name}»?`,
        detail: server.transport === 'stdio'
          ? `На этом компьютере запустится программа:\n${preview([server.command, ...(server.args ?? [])].join(' '))}${extra}`
          : `Приложение будет отправлять запросы на ${server.url}${extra}`,
        buttons: ['Отмена', 'Подключить'],
        defaultId: 0,
        cancelId: 0,
      });
      if (response !== 1) return settings();
      const clean = { ...server, allowed: [] };
      config.mcpServers = [...config.mcpServers.filter((s) => s.name !== server.name), clean];
      secrets.set(`mcp:${server.name}`, Object.keys(values).length ? JSON.stringify(values) : '');
      saveConfig();
      await hub.connect(clean, values);
      return settings();
    },
  );
  handle('settings:removeServer', z.string(), async (name) => {
    config.mcpServers = config.mcpServers.filter((s) => s.name !== name);
    secrets.set(`mcp:${name}`, '');
    saveConfig();
    await hub.disconnect(name);
    return settings();
  });
  handle('scripts:list', z.undefined(), () => store.list().map(({ name, description, params }) => ({ name, description, params: Object.keys(params) })));
  handle('link:open', z.string().url().max(2000), async (url) => {
    if (new URL(url).protocol !== 'https:') return;
    const { response } = await dialog.showMessageBox(window!, {
      message: 'Открыть ссылку в браузере?', detail: url, buttons: ['Отмена', 'Открыть'], defaultId: 0, cancelId: 0,
    });
    if (response === 1) await shell.openExternal(url);
  });

  session.defaultSession.setPermissionRequestHandler((_wc, _permission, done) => done(false));
  const openWindow = () => {
    window = new BrowserWindow({
      width: 1400, height: 900, minWidth: 900, minHeight: 600, backgroundColor: '#0b0620', title: 'Singularity Brain', autoHideMenuBar: true,
      webPreferences: { preload: join(here, '../preload/index.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
    });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    window.webContents.on('will-navigate', (event) => event.preventDefault());
    window.on('closed', () => { window = undefined; });
    void (devUrl ? window.loadURL(devUrl) : window.loadFile(rendererFile));
  };
  openWindow();
  app.on('activate', () => { if (!window) openWindow(); });
  app.on('will-quit', () => void hub.close());

  // Внешние агенты пишут прочитанные id в файл: подсвечиваем их в сцене.
  let seen = 0;
  const readActivity = () => {
    try {
      const text = readFileSync(activityPath(), 'utf8');
      if (text.length < seen) seen = 0;
      const ids = text.slice(seen).split('\n').flatMap((line) => {
        try { return (JSON.parse(line).ids as unknown[]).filter((i): i is string => typeof i === 'string'); } catch { return []; }
      });
      seen = text.length;
      if (ids.length) window?.webContents.send('graph:read', ids.slice(-100));
    } catch { /* файла ещё нет */ }
  };
  try { seen = readFileSync(activityPath(), 'utf8').length; } catch { /* нет */ }
  watchFile(activityPath(), { interval: 1000 }, readActivity);
}

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

// Только одна копия: две затёрли бы друг другу настройки, ключи и чаты и помешали бы установке обновления.
if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (!window) return void app.emit('activate');
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  });
  void app.whenReady().then(main);
} else {
  app.quit();
}
