import { contextBridge, ipcRenderer } from 'electron';
import type { AgentEvent, AgentInfo } from '../shared/agents';
import type { ComputerChannels } from '../shared/computer';
import { AGENT_EVENT, type AgentChannels } from '../shared/ipc';
import { KNOWLEDGE_EVENT, type KnowledgeChannels, type KnowledgeEvent } from '../shared/knowledge-ipc';
import { PACK_EVENT, type PackChannels, type PackEvent } from '../shared/packs';
import type { ErrorKind, Graph, KeyedProvider, McpServerConfig, Note, NoteKind, ProviderId, UpdateState } from '../shared/types';

export interface Settings {
  keys: Record<KeyedProvider, boolean>;
  persistentKeys: boolean;
  knowledgeDir?: string;
  allowExternalScripts: boolean;
  mcpServers: (McpServerConfig & { tools: number; error?: string })[];
}

const invoke = <T>(channel: string, input?: unknown): Promise<T> => ipcRenderer.invoke(channel, input);
const on = <T>(channel: string, listener: (value: T) => void) => { ipcRenderer.on(channel, (_e, value: T) => listener(value)); };

/** Каналы с общими типами. Страница получает только перечисленные здесь функции, а не доступ к любому каналу. */
type Channels = AgentChannels & ComputerChannels & KnowledgeChannels & PackChannels;
const typed = <K extends keyof Channels>(channel: K) => (...input: Channels[K]['input'] extends undefined ? [] : [Channels[K]['input']]) =>
  invoke<Channels[K]['output']>(channel, input[0]);

const api = {
  projects: typed('project:list'),
  createProject: typed('project:create'),
  updateProject: typed('project:update'),
  deleteProject: typed('project:delete'),
  chooseFolder: typed('project:chooseFolder'),
  /** Без id: агенты всех проектов. */
  agents: (projectId?: string) => invoke<AgentInfo[]>('agent:list', projectId),
  approvals: typed('approval:list'),
  openAgent: typed('agent:open'),
  newThread: typed('agent:newThread'),
  sendTo: typed('agent:send'),
  setModel: typed('agent:setModel'),
  resumeAgent: typed('agent:resume'),
  stopAgent: typed('agent:stop'),
  stopAll: (projectId?: string) => invoke<void>('agent:stopAll', projectId),
  deleteAgent: typed('agent:delete'),
  swarms: typed('swarm:list'),
  stopSwarm: typed('swarm:stop'),
  edits: typed('edit:list'),
  revertEdit: typed('edit:revert'),
  onAgent: (listener: (event: AgentEvent) => void) => on(AGENT_EVENT, listener),
  computer: typed('computer:get'),
  setComputer: typed('computer:setEnabled'),
  revokeComputer: typed('computer:revoke'),
  computerLog: typed('computer:log'),
  computerUndos: typed('computer:undos'),
  undoComputer: typed('computer:undo'),
  noteDoc: typed('note:doc'),
  noteCategories: typed('note:categories'),
  saveNote: typed('note:save'),
  createNote: typed('note:create'),
  removeNote: typed('note:remove'),
  resetNote: typed('note:reset'),
  changedNotes: typed('note:changed'),
  removedNotes: typed('note:removed'),
  noteVersions: typed('note:versions'),
  noteVersion: typed('note:version'),
  restoreNote: typed('note:restore'),
  proposals: typed('proposal:list'),
  acceptProposal: typed('proposal:accept'),
  rejectProposal: typed('proposal:reject'),
  onKnowledge: (listener: (event: KnowledgeEvent) => void) => on(KNOWLEDGE_EVENT, listener),
  skills: typed('skill:list'),
  skill: typed('skill:get'),
  saveSkill: typed('skill:save'),
  acceptSkill: typed('skill:accept'),
  rejectSkill: typed('skill:reject'),
  rollbackSkill: typed('skill:rollback'),
  setSkillState: typed('skill:state'),
  removeSkill: typed('skill:remove'),
  setSkillSettings: typed('skill:settings'),
  packs: typed('pack:list'),
  previewPack: typed('pack:preview'),
  addPack: typed('pack:add'),
  packNotes: typed('pack:notes'),
  checkPack: typed('pack:checkUpdate'),
  updatePack: typed('pack:applyUpdate'),
  setPackProjects: typed('pack:projects'),
  allowPackScripts: typed('pack:scripts'),
  removePack: typed('pack:remove'),
  searchPlugins: typed('plugin:search'),
  cancelPlugins: typed('plugin:cancel'),
  comparePlugins: typed('plugin:compare'),
  planInstall: typed('install:plan'),
  runInstall: typed('install:run'),
  cancelInstall: typed('install:cancel'),
  installs: typed('install:history'),
  rollbackInstall: typed('install:rollback'),
  onPack: (listener: (event: PackEvent) => void) => on(PACK_EVENT, listener),
  graph: () => invoke<{ graph: Graph; errors: string[] }>('graph:get'),
  reload: () => invoke<{ graph: Graph; errors: string[] }>('graph:reload'),
  chooseKnowledge: (builtIn: boolean) => invoke<{ graph: Graph; errors: string[]; knowledgeDir?: string } | null>('knowledge:choose', builtIn),
  note: (id: string) => invoke<Note | null>('note:get', id),
  search: (query: string) => invoke<{ id: string; title: string; category: string; kind: NoteKind; snippet: string }[]>('note:search', query),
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
  onRead: (listener: (ids: string[]) => void) => on('graph:read', listener),
};

export type Api = typeof api;
contextBridge.exposeInMainWorld('brain', api);
