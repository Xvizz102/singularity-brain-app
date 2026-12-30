import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { NOTE_KINDS, type Note, type NoteKind } from '../shared/types';

export type CategoryMeta = Record<string, { title?: string; color?: string }>;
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
    note: { id: id as string, title: (title as string).trim(), category, kind: kind as NoteKind, tags, links, sources, body },
  };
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
      const { title, color } = (value ?? {}) as { title?: unknown; color?: unknown };
      const entry: CategoryMeta[string] = {};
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

/** Читает knowledge/<NN-категория>/<slug>.md. Битые заметки пропускаются и попадают в errors. */
export function loadKnowledge(dir: string): LoadResult {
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
    for (const name of readdirSync(categoryPath).sort()) {
      if (!name.endsWith('.md') || name.startsWith('_') || name === 'README.md') continue;
      const path = join(categoryPath, name);
      const file = relative(dir, path).replaceAll('\\', '/');
      const stat = statSync(path);
      if (!stat.isFile() || stat.size > MAX_NOTE_BYTES) {
        errors.push(`${file}: не файл или больше 256 КБ`);
        continue;
      }
      const parsed = parseNote(readFileSync(path, 'utf8'), file, category);
      errors.push(...parsed.errors);
      if (!parsed.note) continue;
      const first = seen.get(parsed.note.id);
      if (first) {
        errors.push(`${file}: id «${parsed.note.id}» уже занят файлом ${first}`);
        continue;
      }
      seen.set(parsed.note.id, file);
      notes.push(parsed.note);
    }
  }
  for (const note of notes) {
    for (const link of note.links) {
      if (!seen.has(link)) errors.push(`${seen.get(note.id)}: ссылка на несуществующую заметку «${link}»`);
    }
  }
  return { notes, errors, categories };
}
