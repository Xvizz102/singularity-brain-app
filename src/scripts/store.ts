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
    description: 'Выжимка по задаче: что делать, чего не делать и чек-лист.',
    params: { task: 'Описание задачи своими словами' },
    code: `
const hits = await tools.brain.search_knowledge({ query: String(params.task), limit: 12 });
const notes = [];
for (const hit of hits) notes.push(await tools.brain.get_note({ id: hit.id }));
const checklists = await tools.brain.get_checklist({ task: String(params.task) });
const short = (n) => '- ' + n.title + ' [' + n.id + ']: ' +
  n.body.split('\\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).slice(0, 2).join(' ').slice(0, 220);
const section = (title, list) => list.length ? '## ' + title + '\\n' + list.join('\\n') : '';
const out = [
  section('Делать', notes.filter((n) => n.kind === 'do').map(short)),
  section('Не делать', notes.filter((n) => n.kind === 'dont').map(short)),
  section('Справка', notes.filter((n) => n.kind === 'reference').map(short)),
  section('Чек-лист', (Array.isArray(checklists) ? checklists : []).slice(0, 2).map((n) => '### ' + n.title + ' [' + n.id + ']\\n' + n.body.slice(0, 1500))),
].filter(Boolean).join('\\n\\n');
return out || 'В базе нет подходящих заметок.';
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
