/** Отдельный MCP-сервер (stdio). База только читается; предложения заметок ждут согласия человека. */
import { appendFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { KnowledgeStore, overlayKey } from '../knowledge/store';
import { ScriptStore } from '../scripts/store';
import { activityPath, overlayDir, scriptsDir, sharedConfigPath, sharedDir } from '../shared/paths';
import type { AppConfig } from '../shared/types';
import { Toolbox } from '../tools/toolbox';
import { buildServer } from './build-server';
import { McpHub } from './hub';

const here = dirname(fileURLToPath(import.meta.url));
const argument = (flag: string): string | undefined => {
  const i = process.argv.indexOf(flag);
  return i === -1 ? undefined : process.argv[i + 1];
};

let config: AppConfig = { allowExternalScripts: false, mcpServers: [] };
try {
  config = { ...config, ...JSON.parse(readFileSync(sharedConfigPath(), 'utf8')) };
} catch {
  // Приложение ещё не запускалось: скрипты выключены.
}
const chosen = argument('--knowledge') ?? process.env.SINGULARITY_KNOWLEDGE ?? config.knowledgeDir;
const knowledge = new KnowledgeStore(resolve(chosen ?? resolve(here, '../knowledge')), overlayDir(overlayKey(chosen)), Boolean(chosen));
for (const error of knowledge.base().errors) console.error(`[singularity-brain] ${error}`);

const scripts = config.allowExternalScripts === true;
const hub = new McpHub();
if (scripts) await Promise.all(config.mcpServers.map((s) => hub.connect(s)));

const toolbox = new Toolbox({
  base: () => knowledge.refresh(),
  propose: (args) => knowledge.propose(args, 'mcp'),
  // Ход внешнего агента серверу не виден: он мог сжать контекст и читает заново.
  dedupe: false,
  store: new ScriptStore(scriptsDir()),
  workerPath: resolve(here, 'sandbox-worker.mjs'),
  external: hub,
  scripts,
  canSave: false,
  // Без окна приложения спросить человека некого, поэтому отказ.
  approve: async () => false,
});

function logRead(ids: string[]): void {
  try {
    mkdirSync(sharedDir(), { recursive: true });
    const line = JSON.stringify({ ids }) + '\n';
    let size = 0;
    try { size = statSync(activityPath()).size; } catch { /* файла ещё нет */ }
    if (size > 512 * 1024) writeFileSync(activityPath(), line);
    else appendFileSync(activityPath(), line);
  } catch {
    // Подсветка в приложении не должна ломать ответ агенту.
  }
}

await buildServer(toolbox, logRead).connect(new StdioServerTransport());
