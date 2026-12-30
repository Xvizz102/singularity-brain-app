import { z } from 'zod';
import type { KnowledgeBase } from '../knowledge/base';
import { NOTE_KINDS, type Note, type ToolOutput, type ToolSpec } from '../shared/types';

const kind = z.enum(NOTE_KINDS as [string, ...string[]]);

export const knowledgeSchemas = {
  search_knowledge: z.object({
    query: z.string().min(1).describe('Что искать'),
    limit: z.number().int().min(1).max(30).optional(),
    kind: kind.optional(),
    category: z.string().optional(),
  }),
  get_note: z.object({ id: z.string().describe('id заметки') }),
  list_categories: z.object({}),
  get_checklist: z.object({
    category: z.string().optional().describe('Папка категории, например 02-layout'),
    task: z.string().optional().describe('Описание задачи, чтобы отобрать подходящие пункты'),
  }),
};

const DESCRIPTIONS: Record<keyof typeof knowledgeSchemas, string> = {
  search_knowledge: 'Полнотекстовый поиск по базе правил. Возвращает id, заголовки и начало текста.',
  get_note: 'Полный текст заметки по id: правило, почему, примеры, как проверить.',
  list_categories: 'Список категорий базы и число заметок в каждой.',
  get_checklist: 'Чек-листы по категории или по описанию задачи: массив заметок. Если подходящих нет, объект с пустым checklists и списком available.',
};

export const toInputSchema = (schema: z.ZodType): Record<string, unknown> => {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  delete json.$schema;
  return json;
};

export const knowledgeToolSpecs: ToolSpec[] = (Object.keys(knowledgeSchemas) as (keyof typeof knowledgeSchemas)[]).map(
  (name) => ({ name, description: DESCRIPTIONS[name], inputSchema: toInputSchema(knowledgeSchemas[name]) }),
);

/** Модели получают английский. Если человек поправил только русский, прилагается и он: он новее. */
const full = (n: Note) => ({
  id: n.id, title: n.title, category: n.category, kind: n.kind, tags: n.tags, links: n.links, sources: n.sources, body: n.body,
  ...(n.stale ? { outdated: 'The English text is older than the Russian one. Follow current_ru.', current_ru: n.ru } : {}),
});

const out = (data: unknown, readIds: string[] = []): ToolOutput => ({ text: JSON.stringify(data), readIds });

export function callKnowledgeTool(base: KnowledgeBase, name: string, raw: unknown): ToolOutput {
  if (!Object.hasOwn(knowledgeSchemas, name)) return { text: `Нет инструмента «${name}»`, readIds: [], isError: true };
  const parsed = knowledgeSchemas[name as keyof typeof knowledgeSchemas].safeParse(raw ?? {});
  if (!parsed.success) return { text: `Неверные аргументы: ${z.prettifyError(parsed.error)}`, readIds: [], isError: true };
  const args = parsed.data as Record<string, any>;
  switch (name) {
    case 'search_knowledge': {
      const hits = base.search(args.query, args);
      return out(hits, hits.map((h) => h.id));
    }
    case 'get_note': {
      const note = base.get(args.id);
      if (!note) return { text: `Заметки «${args.id}» нет в базе`, readIds: [], isError: true };
      return out(full(note), [note.id]);
    }
    case 'list_categories':
      return out(base.categories().map(({ id, title, count }) => ({ id, title, count })));
    default: {
      const inScope = base.notes.filter((n) => n.kind === 'checklist' && (!args.category || n.category === args.category));
      const notes = args.task
        ? base.search(args.task, { kind: 'checklist', category: args.category, limit: 5 }).map((h) => base.get(h.id)!)
        : inScope.slice(0, 5);
      if (notes.length) return out(notes.map(full), notes.map((n) => n.id));
      // Чужие чек-листы не подставляются: агент получает пояснение и сам выбирает из списка.
      return out({
        checklists: [],
        message: args.task ? 'Под эту задачу чек-листа нет. Список доступных в available.' : 'В этой категории чек-листов нет. Список доступных в available.',
        available: base.notes.filter((n) => n.kind === 'checklist').map((n) => ({ id: n.id, title: n.title, category: n.category })),
      });
    }
  }
}
