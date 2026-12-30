import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { NOTE_KINDS, type Note, type NoteKind } from '../shared/types';

export type CategoryMeta = Record<string, { title?: string; titleRu?: string; color?: string }>;
export interface LoadResult { notes: Note[]; errors: string[]; categories: CategoryMeta }

const CATEGORY_DIR = /^\d{2}-[a-z0-9-]+$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_NOTE_BYTES = 256 * 1024;

function stringList(value: unknown, field: string, errors: string[], file: string): string[] {
  if (value == null) return [];
  if (Array.isArray(value) && value.every((v) => typeof v === 'string')) return value;
  errors.push(`${file}: поле «${field}» должно быть списком строк`);
  return [];
}

export function parseNote(source: string, file: string, category: string): { note?: Note; errors: string[] } {
  const errors: string[] = [];
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source);
  if (!match) return { errors: [`${file}: нет блока frontmatter между строками ---`] };
  let meta: Record<string, unknown>;
  try {
    meta = (parseYaml(match[1]) ?? {}) as Record<string, unknown>;
  } catch (e) {
    return { errors: [`${file}: frontmatter не читается как YAML: ${(e as Error).message.split('\n')[0]}`] };
  }
  const { id, title, kind } = meta;
  if (typeof id !== 'string' || !SLUG.test(id)) errors.push(`${file}: «id» должен быть slug из a-z, 0-9 и дефисов`);
  if (typeof title !== 'string' || !title.trim()) errors.push(`${file}: не заполнено поле «title»`);
  if (meta.category !== category) errors.push(`${file}: «category» должна совпадать с папкой «${category}»`);
  if (!NOTE_KINDS.includes(kind as NoteKind)) errors.push(`${file}: «kind» должен быть одним из: ${NOTE_KINDS.join(', ')}`);
  const tags = stringList(meta.tags, 'tags', errors, file);
  const links = stringList(meta.links, 'links', errors, file);
  const sources = stringList(meta.sources, 'sources', errors, file);
  if (sources.some((s) => !/^https?:\/\//.test(s))) errors.push(`${file}: в «sources» нужны адреса http(s)`);
  const body = match[2].trim();
  if (!body) errors.push(`${file}: пустой текст заметки`);
  if (errors.length) return { errors };
  return {
    errors,
    note: {
      id: id as string, title: (title as string).trim(), category, kind: kind as NoteKind, tags, links, sources, body,
      ru: { title: (title as string).trim(), body },
    },
  };
}

/** <slug>.ru.md: только title и тело. Метаданные живут в английском файле. */
export function parseRu(source: string, file: string): { text?: { title: string; body: string }; errors: string[] } {
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source);
  let title: unknown;
  try {
    title = match && (parseYaml(match[1]) as Record<string, unknown> | null)?.title;
  } catch {
    title = undefined;
  }
  const body = match?.[2].trim();
  if (typeof title !== 'string' || !title.trim() || !body) return { errors: [`${file}: нужны frontmatter с «title» и непустой текст`] };
  return { text: { title: title.trim(), body }, errors: [] };
}

/** Текст файла заметки или null, если это не обычный файл или он больше предела. */
function readNoteFile(path: string, file: string, errors: string[]): string | null {
  const stat = statSync(path);
  if (stat.isFile() && stat.size <= MAX_NOTE_BYTES) return readFileSync(path, 'utf8');
  errors.push(`${file}: не файл или больше 256 КБ`);
  return null;
}

/** categories.json: названия и цвета категорий. Без записи берётся имя папки. */
function loadCategories(dir: string, errors: string[]): CategoryMeta {
  const path = join(dir, 'categories.json');
  const meta: CategoryMeta = {};
  if (!existsSync(path)) return meta;
  try {
    const raw: unknown = JSON.parse(readFileSync(path, 'utf8'));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('нужен объект');
    for (const [id, value] of Object.entries(raw)) {
      const { title, titleRu, color } = (value ?? {}) as { title?: unknown; titleRu?: unknown; color?: unknown };
      const entry: CategoryMeta[string] = {};
      if (typeof titleRu === 'string' && titleRu.trim()) entry.titleRu = titleRu.trim();
      else if (titleRu !== undefined) errors.push(`categories.json: у «${id}» поле «titleRu» должно быть непустой строкой`);
      if (typeof title === 'string' && title.trim()) entry.title = title.trim();
      else if (title !== undefined) errors.push(`categories.json: у «${id}» поле «title» должно быть непустой строкой`);
      if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) entry.color = color;
      else if (color !== undefined) errors.push(`categories.json: у «${id}» поле «color» должно быть цветом вида #8f7bff`);
      meta[id] = entry;
    }
  } catch (e) {
    errors.push(`categories.json не читается: ${(e as Error).message}`);
  }
  return meta;
}

/** Читает knowledge/<NN-категория>/<slug>.md и <slug>.ru.md. Битые заметки пропускаются и попадают в errors. */
export function loadKnowledge(dir: string, opts: { checkLinks?: boolean } = {}): LoadResult {
  const notes: Note[] = [];
  const errors: string[] = [];
  if (!existsSync(dir)) return { notes, errors: [`Папка базы не найдена: ${dir}`], categories: {} };
  const categories = loadCategories(dir, errors);
  const seen = new Map<string, string>();
  for (const category of readdirSync(dir).sort()) {
    const categoryPath = join(dir, category);
    if (category.startsWith('.') || category.startsWith('_') || !statSync(categoryPath).isDirectory()) continue;
    if (!CATEGORY_DIR.test(category)) {
      errors.push(`${category}: папка категории должна называться NN-название, например 02-layout`);
      continue;
    }
    const names = readdirSync(categoryPath).sort();
    for (const name of names) {
      if (!name.endsWith('.md') || name.startsWith('_') || name === 'README.md') continue;
      const path = join(categoryPath, name);
      const file = relative(dir, path).replaceAll('\\', '/');
      if (name.endsWith('.ru.md')) {
        if (!names.includes(`${name.slice(0, -6)}.md`)) errors.push(`${file}: нет английского файла ${name.slice(0, -6)}.md`);
        continue;
      }
      const source = readNoteFile(path, file, errors);
      if (source === null) continue;
      const parsed = parseNote(source, file, category);
      errors.push(...parsed.errors);
      if (!parsed.note) continue;
      const first = seen.get(parsed.note.id);
      if (first) {
        errors.push(`${file}: id «${parsed.note.id}» уже занят файлом ${first}`);
        continue;
      }
      const ruName = `${name.slice(0, -3)}.ru.md`;
      if (names.includes(ruName)) {
        const ruFile = `${category}/${ruName}`;
        const ruSource = readNoteFile(join(categoryPath, ruName), ruFile, errors);
        if (ruSource !== null) {
          const ru = parseRu(ruSource, ruFile);
          errors.push(...ru.errors);
          if (ru.text) parsed.note.ru = ru.text;
        }
      }
      seen.set(parsed.note.id, file);
      notes.push(parsed.note);
    }
  }
  if (opts.checkLinks !== false) {
    for (const note of notes) {
      for (const link of note.links) {
        if (!seen.has(link)) errors.push(`${seen.get(note.id)}: ссылка на несуществующую заметку «${link}»`);
      }
    }
  }
  return { notes, errors, categories };
}
