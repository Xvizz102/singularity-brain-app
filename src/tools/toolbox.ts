import { z } from 'zod';
import type { KnowledgeBase } from '../knowledge/base';
import { proposalSchema } from '../knowledge/store';
import type { ToolOutput, ToolSpec } from '../shared/types';
import { callKnowledgeTool, knowledgeToolSpecs, toInputSchema } from './knowledge';
import { runScript, type Limits, type ScriptHost } from '../scripts/runner';
import { savedScriptSchema, type ScriptStore } from '../scripts/store';
import { describeWrappers } from '../scripts/wrappers';

export interface ExternalTools {
  specs(): Record<string, ToolSpec[]>;
  call(server: string, tool: string, args: unknown, signal: AbortSignal): Promise<{ text: string; isError?: boolean }>;
  isAllowed(server: string, tool: string): boolean;
}

export type Approve = ScriptHost['approve'];

const runSchema = z.object({
  code: z.string().optional().describe('Тело async-функции. Доступны tools, params и console.log. Верни короткий итог через return.'),
  name: z.string().optional().describe('Имя сохранённого скрипта вместо code'),
  params: z.record(z.string(), z.unknown()).optional(),
});
const listSchema = z.object({});

export const scriptToolSpecs = (canSave: boolean): ToolSpec[] => [
  {
    name: 'run_script',
    description:
      'Выполняет скрипт над инструментами в изолированной песочнице и возвращает только итог. Используй, когда нужно несколько вызовов подряд. Пример: {"name":"brief","params":{"task":"форма входа"}}. Сигнатуры обёрток даёт list_scripts.',
    inputSchema: toInputSchema(runSchema),
  },
  { name: 'list_scripts', description: 'Сохранённые скрипты и типизированные обёртки, доступные в run_script.', inputSchema: toInputSchema(listSchema) },
  ...(canSave
    ? [{ name: 'save_script', description: 'Сохраняет удачный скрипт под именем, чтобы вызывать его одним запросом.', inputSchema: toInputSchema(savedScriptSchema) }]
    : []),
];

export const proposeSpec: ToolSpec = {
  name: 'propose_skill',
  description: 'Propose a new skill for the knowledge base or a replacement of one. Nothing changes until the human approves it.',
  inputSchema: toInputSchema(proposalSchema),
};

export interface ToolboxOptions {
  base: () => KnowledgeBase;
  /** Кладёт предложение в очередь на согласование. Без него инструмента нет. */
  propose?: (args: unknown) => { id: string };
  /** false: один Toolbox на всё время работы (MCP-сервер), повторы не отсекаются. */
  dedupe?: boolean;
  store: ScriptStore;
  workerPath: string | URL;
  external: ExternalTools;
  scripts: boolean;
  canSave: boolean;
  approve: Approve;
  limits?: Partial<Limits>;
}

/** Все инструменты, которые видит модель: база знаний (только чтение) и скрипты. */
export class Toolbox {
  /** Toolbox живёт один ход, поэтому повторное чтение раздела отдаётся одной строкой. */
  private seen = new Set<string>();

  constructor(private o: ToolboxOptions) {}

  specs(): ToolSpec[] {
    return [
      ...knowledgeToolSpecs,
      ...(this.o.propose ? [proposeSpec] : []),
      ...(this.o.scripts ? scriptToolSpecs(this.o.canSave) : []),
    ];
  }

  async call(name: string, args: unknown, signal: AbortSignal = new AbortController().signal): Promise<ToolOutput> {
    const fail = (text: string): ToolOutput => ({ text, readIds: [], isError: true });
    if (knowledgeToolSpecs.some((s) => s.name === name)) return callKnowledgeTool(this.o.base(), name, args, this.o.dedupe === false ? undefined : this.seen);
    if (!this.specs().some((s) => s.name === name)) return fail(`Нет инструмента «${name}»`);
    if (name === 'propose_skill') {
      try {
        this.o.propose!(args);
        return { text: 'Предложение отправлено человеку на согласование. В базе пока ничего не изменилось.', readIds: [] };
      } catch (e) {
        return fail(e instanceof z.ZodError ? z.prettifyError(e) : (e as Error).message);
      }
    }
    if (name === 'list_scripts') {
      const scripts = this.o.store.list().map(({ name: n, description, params }) => ({ name: n, description, params }));
      return { text: `${JSON.stringify(scripts)}\n\n${describeWrappers(this.servers())}`, readIds: [] };
    }
    if (name === 'save_script') {
      try {
        const saved = this.o.store.save(args);
        return { text: `Скрипт «${saved.name}» сохранён`, readIds: [] };
      } catch (e) {
        return fail(e instanceof z.ZodError ? z.prettifyError(e) : (e as Error).message);
      }
    }
    const parsed = runSchema.safeParse(args ?? {});
    if (!parsed.success) return fail(z.prettifyError(parsed.error));
    const { code, name: saved, params } = parsed.data;
    if (Boolean(code) === Boolean(saved)) return fail('Передай ровно одно: code или name');
    const script = saved ? this.o.store.get(saved) : undefined;
    if (saved && !script) return fail(`Нет сохранённого скрипта «${saved}»`);
    const missing = Object.keys(script?.params ?? {}).filter((key) => params?.[key] === undefined);
    if (missing.length) return fail(`Не хватает параметров: ${missing.join(', ')}`);

    const readIds = new Set<string>();
    const host: ScriptHost = {
      tools: Object.fromEntries(Object.entries(this.servers()).map(([server, specs]) => [server, specs.map((s) => s.name)])),
      needsApproval: (server, tool) => server !== 'brain' && !this.o.external.isAllowed(server, tool),
      approve: this.o.approve,
      call: async (server, tool, callArgs, callSignal) => {
        if (server !== 'brain') return this.o.external.call(server, tool, callArgs, callSignal);
        const result = callKnowledgeTool(this.o.base(), tool, callArgs);
        // Подсвечиваем только прочитанное целиком: поиск внутри скрипта модель не видит.
        if (tool !== 'route') for (const id of result.readIds) readIds.add(id);
        return result;
      },
    };
    const result = await runScript(this.o.workerPath, code ?? script!.code, params ?? {}, host, { signal, limits: this.o.limits });
    const logs = result.logs ? `\n\nЛог:\n${result.logs}` : '';
    return { text: (result.ok ? result.output : `Ошибка скрипта: ${result.output}`) + logs, readIds: [...readIds], isError: !result.ok };
  }

  private servers(): Record<string, ToolSpec[]> {
    return { ...this.o.external.specs(), brain: knowledgeToolSpecs };
  }
}
