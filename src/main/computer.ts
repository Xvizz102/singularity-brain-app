/** Связка набора «весь компьютер» с Electron: диалоги, окна, снимки, корзина, IPC. */
import { BrowserWindow, clipboard, desktopCapturer, dialog, screen, shell } from 'electron';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';
import { narrowest, type Runtime } from '../agents/runtime';
import { ComputerPack, type AgentFacts, type Ask, type Desktop } from '../computer/pack';
import { ComputerStore } from '../computer/store';
import type { AgentEvent, Approval, Id } from '../shared/agents';
import { preview } from '../shared/preview';

interface Setup {
  data: string;
  appDirs: string[];
  window(): BrowserWindow | undefined;
  runtime(): Runtime;
  /** Общая очередь диалогов приложения. */
  inTurn<T>(show: () => Promise<T>): Promise<T>;
  emit(event: AgentEvent): void;
  handle<S extends z.ZodType>(channel: string, schema: S, fn: (input: z.infer<S>) => unknown): void;
}

const WHERE: Record<string, string> = {
  'claude-code': 'уйдёт в Anthropic', anthropic: 'уйдёт в Anthropic', openai: 'уйдёт в OpenAI',
  gemini: 'уйдёт в Google', openrouter: 'уйдёт в OpenRouter и провайдеру модели', ollama: 'останется на этом компьютере',
};

const LIMIT = 1568;

export function setupComputer(s: Setup) {
  const store = new ComputerStore(join(s.data, 'computer'));
  const env = { platform: process.platform, home: homedir(), appDirs: s.appDirs };

  const sources = async (size: { width: number; height: number }, types: ('window' | 'screen')[]) => {
    const own = s.window()?.getMediaSourceId();
    return (await desktopCapturer.getSources({ types, thumbnailSize: size })).filter((x) => x.id !== own);
  };

  const desktop: Desktop = {
    trash: (path) => shell.trashItem(path),
    openPath: (path) => shell.openPath(path),
    openExternal: (url) => shell.openExternal(url),
    windows: async () => (await sources({ width: 0, height: 0 }, ['window'])).map((x) => ({ id: x.id, title: x.name })),
    async capture(id) {
      const { size, scaleFactor, id: main } = screen.getPrimaryDisplay();
      const full = { width: Math.round(size.width * scaleFactor), height: Math.round(size.height * scaleFactor) };
      // Окно приложения в кадр не попадает (Windows и macOS).
      s.window()?.setContentProtection(true);
      try {
        const list = await sources(full, [id ? 'window' : 'screen']);
        const source = id ? list.find((x) => x.id === id) : list.find((x) => x.display_id === String(main)) ?? list[0];
        if (!source || source.thumbnail.isEmpty()) throw new Error('Cannot capture. On macOS allow screen recording for the app');
        let image = source.thumbnail;
        const { width, height } = image.getSize();
        const k = LIMIT / Math.max(width, height);
        if (k < 1) image = image.resize({ width: Math.round(width * k), height: Math.round(height * k) });
        return { mime: 'image/jpeg', data: image.toJPEG(80).toString('base64') };
      } finally {
        s.window()?.setContentProtection(false);
      }
    },
    clipboardRead: async () => clipboard.readText(),
    clipboardWrite: async (text) => { await clipboard.writeText(text); },
  };

  const agent = (id: Id): AgentFacts => {
    const runtime = s.runtime();
    const me = runtime.open(id);
    if (!me) throw new Error('No such agent');
    let root = me;
    const modes = [me.permission, runtime.project(me.projectId).permission];
    for (let next = me; next.parentId;) {
      const parent = runtime.open(next.parentId);
      if (!parent) break;
      modes.push(parent.permission);
      // Координатор не «чат»: каждый тред получает разрешения отдельно.
      if (parent.role !== 'coordinator') root = parent;
      next = parent;
    }
    return { title: me.title, permission: narrowest(...modes), rootId: root.id, imagesGoTo: me.model.provider === 'ollama' && /[:-]cloud$/.test(me.model.model) ? 'уйдёт в Ollama Cloud' : WHERE[me.model.provider] };
  };

  const confirm = (ask: Ask, signal: AbortSignal) => {
    const approval: Approval = { id: randomUUID(), agentId: ask.agentId, tool: ask.tool, summary: ask.summary, detail: ask.detail };
    s.emit({ type: 'approval', approval });
    return s.inTurn(async () => {
      const window = s.window();
      if (!window || signal.aborted) return 0;
      const { response } = await dialog.showMessageBox(window, {
        type: 'warning', title: 'Разрешить действие на компьютере?', message: ask.summary, detail: ask.detail,
        buttons: ask.buttons, defaultId: 0, cancelId: 0, noLink: true, signal,
      });
      return signal.aborted ? 0 : response;
    }).finally(() => s.emit({ type: 'approval_done', id: approval.id }));
  };

  const pack = new ComputerPack({ store, env, desktop, agent, project: (id) => s.runtime().project(id), confirm });

  const id = z.string().uuid();
  const state = (projectId: Id) => ({ enabled: store.enabled(projectId), grants: store.grants(projectId) });
  s.handle('computer:get', id, state);
  s.handle('computer:setEnabled', z.object({ projectId: id, on: z.boolean() }), ({ projectId, on }) => s.inTurn(async () => {
    const project = s.runtime().project(projectId);
    if (on && !store.enabled(projectId)) {
      const { response } = await dialog.showMessageBox(s.window()!, {
        type: 'warning',
        message: `Дать агентам проекта «${preview(project.name, 100)}» доступ к компьютеру?`,
        detail: 'Агенты любых моделей смогут просить файлы вне папки проекта, открывать программы и ссылки, читать буфер обмена и делать снимки экрана. На каждое действие или папку появится отдельный вопрос. Ключи, пароли и системные папки закрыты всегда.',
        buttons: ['Отмена', 'Включить'], defaultId: 0, cancelId: 0, noLink: true,
      });
      if (response !== 1) return state(projectId);
    }
    store.setEnabled(projectId, on);
    if (!on) pack.forget(projectId);
    return state(projectId);
  }));
  s.handle('computer:revoke', z.object({ projectId: id, root: z.string().max(1000) }), ({ projectId, root }) => {
    store.revoke(projectId, root);
    pack.forget(projectId);
    return state(projectId);
  });
  s.handle('computer:log', id, (projectId) => store.actions(projectId));
  s.handle('computer:undos', id, (projectId) => store.undos(projectId));
  s.handle('computer:undo', z.object({ projectId: id, id }), (input) => {
    store.revert(env, input.projectId, input.id);
    return store.undos(input.projectId);
  });
  return pack;
}
