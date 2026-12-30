import { z } from 'zod';
import type { KnowledgeBase } from '../knowledge/base';
import type { ToolOutput, ToolSpec } from '../shared/types';

export const knowledgeSchemas = {
  route: z.object({ task: z.string().min(1).max(2000).describe('The task in one or two sentences, in English') }),
  read_skill: z.object({
    id: z.string().max(120).describe('Skill id from route, e.g. official/company-site'),
    sections: z.array(z.string().max(80)).max(20).optional().describe('Only these sections or references/*.md. Omit for the whole skill'),
  }),
};

const DESCRIPTIONS: Record<keyof typeof knowledgeSchemas, string> = {
  route: 'Find the 1 to 3 skills of the knowledge base that fit a task, with the sections to read and their token cost. Call before starting work.',
  read_skill: 'Read a skill of the knowledge base: exact steps, decisions, mistakes to avoid and the Done when checklist. Read only the sections you need.',
};

export const toInputSchema = (schema: z.ZodType): Record<string, unknown> => {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  delete json.$schema;
  return json;
};

export const knowledgeToolSpecs: ToolSpec[] = (Object.keys(knowledgeSchemas) as (keyof typeof knowledgeSchemas)[]).map(
  (name) => ({ name, description: DESCRIPTIONS[name], inputSchema: toInputSchema(knowledgeSchemas[name]) }),
);

/** seen: разделы, уже отданные этой модели в текущем ходу. Без него повторы отдаются целиком. */
export function callKnowledgeTool(base: KnowledgeBase, name: string, raw: unknown, seen?: Set<string>): ToolOutput {
  const fail = (text: string): ToolOutput => ({ text, readIds: [], isError: true });
  if (!Object.hasOwn(knowledgeSchemas, name)) return fail(`Нет инструмента «${name}»`);
  if (name === 'route') {
    const parsed = knowledgeSchemas.route.safeParse(raw ?? {});
    if (!parsed.success) return fail(`Bad arguments: ${z.prettifyError(parsed.error)}`);
    const route = base.route(parsed.data.task);
    return { text: JSON.stringify(route), readIds: route.skills.map((s) => s.id) };
  }
  const parsed = knowledgeSchemas.read_skill.safeParse(raw ?? {});
  if (!parsed.success) return fail(`Bad arguments: ${z.prettifyError(parsed.error)}`);
  const result = base.read(parsed.data.id, parsed.data.sections, seen);
  return 'error' in result ? fail(result.error) : { text: result.text, readIds: result.ids };
}
