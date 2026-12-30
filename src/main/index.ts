import { app, BrowserWindow, dialog, ipcMain, session, shell, type IpcMainInvokeEvent } from 'electron';
import electronUpdater from 'electron-updater';
import { readFileSync, watchFile } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { z } from 'zod';
import { KnowledgeStore, overlayKey } from '../knowledge/store';
import { KNOWLEDGE_EVENT, type KnowledgeEvent } from '../shared/knowledge-ipc';
import { registerKnowledgeIpc } from './knowledge-ipc';
import { within } from '../agents/files';
import { ensurePersonal } from '../agents/migrate';
import { Runtime } from '../agents/runtime';
import { AgentStore } from '../agents/store';
import { errorKind, NO_KEY } from '../chat/errors';
import type { Provider } from '../chat/types';
import { anthropicProvider } from '../chat/providers/anthropic';
import { claudeCodeProvider } from '../chat/providers/claude-code';
import { geminiProvider } from '../chat/providers/gemini';
import { ollamaProvider } from '../chat/providers/ollama';
import { openaiProvider } from '../chat/providers/openai';
import { openrouterProvider } from '../chat/providers/openrouter';
import { McpHub, serverConfigSchema, type McpSecrets } from '../mcp/hub';
import { setupPacks } from '../packs';
import { isTainted } from '../packs/taint';
import { PACK_EVENT } from '../shared/packs';
import { ScriptStore } from '../scripts/store';
import { preview } from '../shared/preview';
import { activityPath, overlayDir, scriptsDir, sharedConfigPath, sharedDir } from '../shared/paths';
import type { AppConfig, KeyedProvider, ProviderId } from '../shared/types';
import { Toolbox, type Approve } from '../tools/toolbox';
import { AGENT_EVENT } from '../shared/ipc';
import { SWARM_LAYOUTS, SWARM_SIZE, type AgentEvent, type Approval, type ToolPack } from '../shared/agents';
import { realpathSync } from 'node:fs';
import { withVision } from '../computer/vision';
import { setupComputer } from './computer';
import { readJson, Secrets, writeJson } from './store';
import { updateMode, Updater } from './updater';

const here = fileURLToPath(new URL('.', import.meta.url));
const rendererFile = join(here, '../renderer/index.html');
const devUrl = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL;
const bundled = (name: string) => (app.isPackaged ? join(process.resourcesPath, name) : join(app.getAppPath(), name));
const workerPath = () => (app.isPackaged ? join(process.resourcesPath, 'mcp/sandbox-worker.mjs') : bundled('dist-mcp/sandbox-worker.mjs'));

const KEYED = ['anthropic', 'openai', 'gemini', 'openrouter'] as const;
const providerId = z.enum(['claude-code', ...KEYED, 'ollama']);
const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
const modelRef = z.object({ provider: providerId, model: z.string().min(1).max(200), effort: z.enum(['low', 'medium', 'high']).optional() });
const projectName = z.string().trim().min(1).max(80);
const swarmSettings = z.object({
  on: z.boolean(),
  size: z.number().int().min(SWARM_SIZE.min).max(SWARM_SIZE.max),
  layout: z.enum(SWARM_LAYOUTS),
  tokenLimit: z.number().int().min(1000).optional(),
});
const projectPatch = z.object({
  name: projectName.optional(),
  instructions: z.string().max(20_000).optional(),
  memory: z.string().max(20_000).optional(),
  defaults: z.object({ coordinator: modelRef, worker: modelRef }).optional(),
  mcpServers: z.array(z.string().max(40)).max(100).optional(),
  permission: z.enum(['ask', 'edits', 'plan']).optional(),
  tokenLimit: z.number().int().min(1000).optional(),
  swarm: swarmSettings.optional(),
  archived: z.boolean().optional(),
}).strict();

let window: BrowserWindow | undefined;
let knowledge: KnowledgeStore;

function main(): void {
  const data = app.getPath('userData');
  const secrets = new Secrets(join(data, 'keys.json'));
  const configPath = join(data, 'config.json');
  const config: AppConfig = readJson<AppConfig>(configPath, { allowExternalScripts: false, mcpServers: [] });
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
      message: `Скрипт агента хочет вызвать «${preview(tool, 200)}» на сервере «${server}»`,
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

  const rawProvider = (id: ProviderId): Provider => {
    if (id === 'claude-code') return claudeCodeProvider();
    if (id === 'ollama') return ollamaProvider();
    const key = secrets.get(id);
    if (!key) throw new Error(NO_KEY);
    return { anthropic: anthropicProvider, openai: openaiProvider, gemini: geminiProvider, openrouter: openrouterProvider }[id](key);
  };

  const provider = (id: ProviderId): Provider => withVision(id, rawProvider(id));

  let updater: Updater | undefined;
  // Диалоги показываются по одному: иначе второй закроет первый.
  let dialogs: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(show: () => Promise<T>): Promise<T> => {
    const next = dialogs.then(show);
    dialogs = next.catch(() => {});
    return next;
  };
  const confirm = (approval: Approval, always: string | undefined, signal: AbortSignal) => inTurn(async () => {
    if (!window || signal.aborted) return 'deny' as const;
    const { response } = await dialog.showMessageBox(window, {
      type: 'warning',
      title: 'Разрешить действие агента?',
      message: approval.summary,
      detail: approval.detail,
      buttons: ['Не разрешать', 'Разрешить один раз', ...(always ? [preview(always, 100)] : [])],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
      signal,
    });
    if (signal.aborted || response === 0) return 'deny' as const;
    return response === 2 ? ('always' as const) : ('once' as const);
  });

  const appUrl = devUrl ?? pathToFileURL(rendererFile).href;
  const handle = <S extends z.ZodType>(channel: string, schema: S, fn: (input: z.infer<S>) => unknown) => {
    ipcMain.handle(channel, (event: IpcMainInvokeEvent, input: unknown) => {
      const url = event.senderFrame?.url ?? '';
      if (event.sender !== window?.webContents || !url.startsWith(appUrl)) throw new Error('Чужой отправитель');
      return fn(schema.parse(input));
    });
  };

  const emit = (event: AgentEvent) => {
    window?.webContents.send(AGENT_EVENT, event);
    if (event.type === 'agent') updater?.refresh();
  };
  let runtime!: Runtime;
  const computer = setupComputer({
    data, appDirs: [data, sharedDir(), app.getAppPath(), ...(app.isPackaged ? [dirname(app.getPath('exe'))] : [])],
    window: () => window, runtime: () => runtime, inTurn, emit, handle,
  });
  // Скиллы и плагины подключаются ниже, после регистрации IPC: список читается на каждом ходу.
  const packs: ToolPack[] = [computer];
  runtime = new Runtime({
    packs,
    store: new AgentStore(join(data, 'projects')),
    provider,
    toolbox: ({ agentId, approve: ask, servers, canSave }) => new Toolbox({
      base: () => knowledge.base(), store, workerPath: workerPath(), scripts: true, canSave, approve: ask,
      // canSave снят в режиме планирования: тогда и предлагать заметки нельзя.
      propose: canSave ? (args) => {
        const proposal = knowledge.propose(args, agentId);
        knowledgeChanged({ noteIds: [], proposals: knowledge.proposals().length });
        return proposal;
      } : undefined,
      external: {
        specs: () => Object.fromEntries(Object.entries(hub.specs()).filter(([name]) => servers.includes(name))),
        call: async (server, tool, args, signal) => servers.includes(server)
          ? hub.call(server, tool, args, signal)
          : { text: `Сервер «${server}» этому проекту недоступен`, isError: true },
        isAllowed: (server, tool) => servers.includes(server) && hub.isAllowed(server, tool),
      },
    }),
    confirm,
    approveExternal: (server, tool, args, signal) => inTurn(() => approve(server, tool, args, signal)),
    emit,
    protectedDirs: [data, sharedDir()],
    serverNames: () => config.mcpServers.map((s) => s.name),
  });
  const personal = ensurePersonal(runtime, data);

  const mode = updateMode(app.isPackaged, process.platform, process.env.APPIMAGE);
  updater = new Updater({
    version: app.getVersion(),
    mode,
    auto: config.autoUpdate !== false,
    installer: mode === 'self' ? electronUpdater.autoUpdater : undefined,
    isBusy: () => runtime.busy,
    onChange: (state) => window?.webContents.send('update:state', state),
  });
  updater.start();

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
  handle('note:get', z.string(), (id) => knowledge.base().get(id) ?? null);
  handle('note:search', z.string().max(500), (q) => knowledge.base().search(q));
  registerKnowledgeIpc(handle, { store: () => knowledge, changed: knowledgeChanged });
  // Предложения от внешнего MCP-агента появляются на диске: сообщаем странице.
  let proposalsSeen = knowledge.proposals().length;
  const proposalsTimer = setInterval(() => {
    const count = knowledge.proposals().length;
    if (count !== proposalsSeen) knowledgeChanged({ noteIds: [], proposals: (proposalsSeen = count) });
  }, 3000);
  app.on('will-quit', () => clearInterval(proposalsTimer));
  handle('project:list', z.undefined(), () => runtime.listProjects());
  handle('project:create', z.object({ name: projectName }), ({ name }) => runtime.createProject(name));
  handle('project:update', z.object({ id: uuid, patch: projectPatch }), async ({ id, patch }) => {
    const current = runtime.project(id);
    // Расширение прав подтверждает человек в окне главного процесса.
    const rank = { plan: 0, ask: 1, edits: 2 };
    if (patch.permission && rank[patch.permission] > rank[current.permission]) {
      const { response } = await dialog.showMessageBox(window!, {
        type: 'warning',
        message: `Расширить права агентов проекта «${preview(current.name, 100)}»?`,
        detail: patch.permission === 'edits'
          ? 'Агенты будут менять файлы папки проекта без вопросов. Команды по-прежнему спрашивают.'
          : 'Агенты смогут предлагать правки файлов и команды, каждое действие с вашим подтверждением.',
        buttons: ['Отмена', 'Расширить'],
        defaultId: 0,
        cancelId: 0,
      });
      if (response !== 1) delete patch.permission;
    }
    return runtime.updateProject(id, patch);
  });
  handle('project:delete', uuid, async (id) => {
    if (id === personal.id) throw new Error('[personal] Проект «Личное» не удаляется');
    const { response } = await dialog.showMessageBox(window!, {
      type: 'warning',
      message: `Удалить проект «${preview(runtime.project(id).name, 100)}»?`,
      detail: 'Переписка агентов и история правок пропадут. Файлы в папке проекта останутся.',
      buttons: ['Отмена', 'Удалить'],
      defaultId: 0,
      cancelId: 0,
    });
    if (response === 1) runtime.deleteProject(id);
  });
  // Папка приходит только из системного диалога: страница не может подставить свою.
  handle('project:chooseFolder', z.object({ id: uuid, clear: z.boolean().optional() }), async ({ id, clear }) => {
    runtime.project(id);
    if (clear) return runtime.updateProject(id, { folder: null });
    const { canceled, filePaths } = await dialog.showOpenDialog(window!, {
      title: 'Папка проекта', buttonLabel: 'Выбрать папку', properties: ['openDirectory', 'createDirectory'],
    });
    if (canceled || !filePaths[0]) return null;
    const folder = realpathSync.native(filePaths[0]);
    if ([data, sharedDir()].some((d) => within(d, folder))) throw new Error('[forbidden-folder] Это служебная папка приложения');
    return runtime.updateProject(id, { folder });
  });
  handle('agent:list', uuid.optional(), (id) => runtime.listAgents(id));
  handle('agent:open', uuid, (id) => runtime.open(id));
  handle('agent:newThread', z.object({ projectId: uuid, title: projectName }), ({ projectId, title }) => runtime.newThread(projectId, title));
  handle('agent:send', z.object({ agentId: uuid, text: z.string().min(1).max(100_000), swarm: swarmSettings.optional() }), ({ agentId, text, swarm }) => { void runtime.send(agentId, text, swarm); });
  handle('agent:setModel', z.object({ agentId: uuid, model: modelRef }), ({ agentId, model }) => runtime.setModel(agentId, model));
  handle('agent:resume', uuid, (id) => runtime.resume(id));
  handle('agent:stop', uuid, (id) => runtime.stop(id));
  handle('agent:stopAll', uuid.optional(), (id) => runtime.stopAll(id));
  handle('agent:delete', uuid, (id) => runtime.deleteAgent(id));
  handle('approval:list', z.undefined(), () => runtime.approvals());
  handle('swarm:list', uuid, (id) => runtime.listSwarms(id));
  handle('swarm:stop', uuid, (id) => runtime.stopSwarm(id));
  handle('edit:list', uuid, (id) => runtime.listEdits(id));
  handle('edit:revert', z.object({ projectId: uuid, editId: uuid }), ({ projectId, editId }) => runtime.revert(projectId, editId));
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
  packs.push(setupPacks({
    dataDir: data,
    handle,
    projectDir: (id) => runtime.project(id).folder ?? undefined,
    mayWrite: (_projectId, agentId) => {
      const agent = runtime.get(agentId);
      return Boolean(agent) && runtime.permissionOf(agent!) !== 'plan';
    },
    // Текущий ход лежит в draft: страница, прочитанная только что, тоже считается.
    tainted: (agentId) => {
      const agent = runtime.get(agentId);
      return isTainted(agent && [...agent.messages, ...(agent.draft ? [agent.draft] : [])]);
    },
    emit: (event) => window?.webContents.send(PACK_EVENT, event),
    confirm: (message, detail, yes, signal) => inTurn(async () => {
      if (!window || signal?.aborted) return false;
      const { response } = await dialog.showMessageBox(window, { type: 'warning', message, detail, buttons: ['Отмена', yes], defaultId: 0, cancelId: 0, noLink: true, signal });
      return response === 1;
    }),
  }));
  app.on('activate', () => { if (!window) openWindow(); });
  app.on('will-quit', () => { runtime.stopAll(); void hub.close(); });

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
