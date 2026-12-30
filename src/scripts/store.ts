import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

export const savedScriptSchema = z.object({
  name: z.string().regex(/^[a-z][a-z0-9_-]{0,40}$/, 'имя: a-z, 0-9, _ и -, до 41 символа'),
  description: z.string().min(1).max(300),
  params: z.record(z.string(), z.string()).default({}).describe('Имя параметра -> что в нём передать'),
  code: z.string().min(1).max(20_000),
});
export type SavedScript = z.infer<typeof savedScriptSchema>;

/** Готовый пример: один запрос с описанием задачи даёт сжатую выжимку из базы. */
export const BUILTIN_SCRIPTS: SavedScript[] = [
  {
    name: 'brief',
    description: 'Выжимка по задаче: чего не делать и как проверить, из подходящих скиллов.',
    params: { task: 'Описание задачи по-английски' },
    code: `
const found = await tools.brain.route({ task: String(params.task) });
if (!found.skills.length) return found.index + '\\n\\n' + found.next;
const parts = [];
for (const s of found.skills) parts.push(await tools.brain.read_skill({ id: s.id, sections: ['do-not', 'done-when'] }));
return parts.join('\\n\\n');
`.trim(),
  },
];

export class ScriptStore {
  constructor(private dir: string) {}

  list(): SavedScript[] {
    const saved: SavedScript[] = [];
    if (existsSync(this.dir)) {
      for (const file of readdirSync(this.dir).sort()) {
        if (!file.endsWith('.json')) continue;
        try {
          const script = savedScriptSchema.parse(JSON.parse(readFileSync(join(this.dir, file), 'utf8')));
          if (!BUILTIN_SCRIPTS.some((b) => b.name === script.name)) saved.push(script);
        } catch {
          // Повреждённый файл не должен ломать остальные скрипты.
        }
      }
    }
    return [...BUILTIN_SCRIPTS, ...saved];
  }

  get(name: string): SavedScript | undefined { return this.list().find((s) => s.name === name); }

  save(input: unknown): SavedScript {
    const script = savedScriptSchema.parse(input);
    if (BUILTIN_SCRIPTS.some((b) => b.name === script.name)) throw new Error(`Скрипт «${script.name}» встроенный, выберите другое имя`);
    mkdirSync(this.dir, { recursive: true });
    writeFileSync(join(this.dir, `${script.name}.json`), JSON.stringify(script, null, 2), { mode: 0o600 });
    return script;
  }
}
