import { contextBridge, ipcRenderer } from 'electron';
import type { Chat, ChatEvent, ErrorKind, Graph, KeyedProvider, McpServerConfig, Note, NoteKind, ProviderId, UpdateState } from '../shared/types';

export interface Settings {
  keys: Record<KeyedProvider, boolean>;
  persistentKeys: boolean;
  knowledgeDir?: string;
  allowExternalScripts: boolean;
  mcpServers: (McpServerConfig & { tools: number; error?: string })[];
}

const invoke = <T>(channel: string, input?: unknown): Promise<T> => ipcRenderer.invoke(channel, input);
const on = <T>(channel: string, listener: (value: T) => void) => { ipcRenderer.on(channel, (_e, value: T) => listener(value)); };

const api = {
  graph: () => invoke<{ graph: Graph; errors: string[] }>('graph:get'),
  reload: () => invoke<{ graph: Graph; errors: string[] }>('graph:reload'),
  chooseKnowledge: (builtIn: boolean) => invoke<{ graph: Graph; errors: string[]; knowledgeDir?: string } | null>('knowledge:choose', builtIn),
  note: (id: string) => invoke<Note | null>('note:get', id),
  search: (query: string) => invoke<{ id: string; title: string; category: string; kind: NoteKind; snippet: string }[]>('note:search', query),
  chats: () => invoke<{ id: string; title: string; updatedAt: number }[]>('chat:list'),
  newChat: () => invoke<Chat>('chat:new'),
  openChat: (id: string) => invoke<Chat | null>('chat:open', id),
  deleteChat: (id: string) => invoke<void>('chat:delete', id),
  send: (request: { chatId: string; text: string; provider: ProviderId; model: string }) => invoke<void>('chat:send', request),
  stop: (chatId: string) => invoke<void>('chat:stop', chatId),
  models: (provider: ProviderId) => invoke<{ models: string[]; error?: string; kind?: ErrorKind }>('models:list', provider),
  settings: () => invoke<Settings>('settings:get'),
  setKey: (provider: KeyedProvider, key: string) => invoke<Settings>('settings:key', { provider, key }),
  setExternalScripts: (value: boolean) => invoke<Settings>('settings:external', value),
  addServer: (server: McpServerConfig, secrets: Record<string, string>) => invoke<Settings>('settings:addServer', { server, secrets }),
  removeServer: (name: string) => invoke<Settings>('settings:removeServer', name),
  scripts: () => invoke<{ name: string; description: string; params: string[] }[]>('scripts:list'),
  openLink: (url: string) => invoke<void>('link:open', url),
  updateState: () => invoke<UpdateState>('update:state'),
  checkUpdate: () => invoke<UpdateState>('update:check'),
  setAutoUpdate: (value: boolean) => invoke<UpdateState>('update:auto', value),
  installUpdate: () => invoke<void>('update:install'),
  onUpdate: (listener: (state: UpdateState) => void) => on('update:state', listener),
  onChat: (listener: (event: ChatEvent) => void) => on('chat:event', listener),
  onRead: (listener: (ids: string[]) => void) => on('graph:read', listener),
};

export type Api = typeof api;
contextBridge.exposeInMainWorld('brain', api);
