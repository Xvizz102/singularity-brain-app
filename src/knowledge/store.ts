/**
 * Слои базы: встроенная папка только читается, правки человека лежат в overlay поверх неё и переживают обновления.
 * overlay/notes/<категория>/<id>.md и .ru.md, meta/<id>.json, history/<id>/<версия>.json, proposals/<uuid>.json.
 */
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { z } from 'zod';
import type { ChangedNote, LangText, NoteDoc, NoteDraft, NoteMeta, NoteProposal, NoteVersion, NoteVersionInfo } from '../shared/knowledge-ipc';
import { NOTE_KINDS, type Note, type NoteKind } from '../shared/types';
import { KnowledgeBase } from './base';
import { loadKnowledge, type CategoryMeta } from './load';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VERSION_ID = /^\d{13}-[0-9a-f]{8}$/;
export const MAX_PROPOSALS = 100;

export const slugSchema = z.string().max(80).regex(SLUG, 'id: a-z, 0-9 и дефисы');
export const textSchema = z.object({ title: z.string().trim().min(1).max(200), body: z.string().trim().min(1).max(60_000) });
export const metaShape = {
  tags: z.array(z.string().min(1).max(60)).max(30).optional(),
  links: z.array(slugSchema).max(50).optional(),
  sources: z.array(z.string().max(500).regex(/^https?:\/\//, 'источник: адрес http(s)')).max(30).optional(),
};
const kindSchema = z.enum(NOTE_KINDS as [NoteKind, ...NoteKind[]]);

export const proposalSchema = z.object({
  noteId: slugSchema.describe('Note id. A new id creates a note, an existing one edits it'),
  category: z.string().max(80).optional().describe('Category folder, required for a new note'),
  kind: kindSchema.optional().describe('Required for a new note'),
  ru: textSchema.optional().describe('Russian text for the human'),
  en: textSchema.optional().describe('English text for models: short imperative instructions'),
  reason: z.string().trim().min(1).max(1000).describe('Why this should be in the base'),
  ...metaShape,
});

/** Где лежат правки для этой папки базы. */
export function overlayKey(chosenDir: string | undefined): string {
  return chosenDir ? createHash('sha256').update(resolve(chosenDir)).digest('hex').slice(0, 12) : 'builtin';
}

interface Meta { baseHash?: string; stale?: boolean; removed?: boolean }

const hashNote = (n: Note): string =>
  createHash('sha256').update(JSON.stringify([n.title, n.body, n.ru.title, n.ru.body, n.category, n.kind, n.tags, n.links, n.sources])).digest('hex');
const metaOf = ({ category, kind, tags, links, sources }: NoteMeta): NoteMeta => ({ category, kind, tags, links, sources });
const langs = (n: Note) => ({ ru: { ...n.ru }, en: { title: n.title, body: n.body } });

function readJson<T>(path: string, fallback: T): T {
  try { return JSON.parse(readFileSync(path, 'utf8')) as T; } catch { return fallback; }
}

/** Через временный файл: прерванная запись не оставит половину заметки. */
function write(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(`${path}.tmp`, text);
  renameSync(`${path}.tmp`, path);
}

export class KnowledgeStore {
  private builtin = new Map<string, Note>();
  private meta: CategoryMeta = {};
  private current!: KnowledgeBase;
  private stamp = 0;

  /** required: папку базы выбрал человек, и её отсутствие это ошибка. */
  constructor(private baseDir: string, private overlayDir: string, private required = false) {
    this.reload();
  }

  base(): KnowledgeBase { return this.current; }

  /** Перечитывает, если правки сделал другой процесс (приложение при работающем MCP-сервере). */
  refresh(): KnowledgeBase {
    if (this.readStamp() !== this.stamp) this.reload();
    return this.current;
  }

  reload(): KnowledgeBase {
    this.stamp = this.readStamp();
    const loaded = !this.required && !existsSync(this.baseDir) ? { notes: [], errors: [], categories: {} } : loadKnowledge(this.baseDir);
    this.meta = loaded.categories;
    this.builtin = new Map(loaded.notes.map((n) => [n.id, n]));
    const errors = [...loaded.errors];
    const merged = new Map(this.builtin);
    for (const id of this.builtin.keys()) if (this.readMeta(id).removed) merged.delete(id);
    const notesDir = join(this.overlayDir, 'notes');
    if (existsSync(notesDir)) {
      const own = loadKnowledge(notesDir, { checkLinks: false });
      errors.push(...own.errors.map((e) => `правки: ${e}`));
      for (const note of own.notes) {
        const meta = this.readMeta(note.id);
        if (meta.removed) continue;
        merged.set(note.id, meta.stale ? { ...note, stale: true } : note);
      }
    }
    const notes = [...merged.values()].sort((a, b) => a.category.localeCompare(b.category) || a.id.localeCompare(b.id));
    return (this.current = new KnowledgeBase(notes, errors, this.meta));
  }

  doc(id: string): NoteDoc | null {
    const note = this.current.get(id);
    if (!note) return null;
    const original = this.builtin.get(id);
    const meta = this.readMeta(id);
    const origin = !original ? 'own' : existsSync(this.file(note, 'md')) ? 'edited' : 'builtin';
    return {
      id, ...metaOf(note), ...langs(note), stale: Boolean(note.stale), origin,
      ...(origin === 'edited' ? { original: langs(original!) } : {}),
      baseChanged: origin === 'edited' && meta.baseHash !== undefined && meta.baseHash !== hashNote(original!),
    };
  }

  categories(): { id: string; title: string; titleEn: string }[] {
    const ids = new Set([...Object.keys(this.meta), ...this.current.notes.map((n) => n.category)]);
    const en = new Map(this.current.categories('en').map((c) => [c.id, c.title]));
    const ru = new Map(this.current.categories('ru').map((c) => [c.id, c.title]));
    return [...ids].sort().map((id) => ({
      id, title: ru.get(id) ?? this.meta[id]?.titleRu ?? id, titleEn: en.get(id) ?? this.meta[id]?.title ?? id,
    }));
  }

  save(input: NoteDraft & { id: string }): NoteDoc {
    const id = slugSchema.parse(input.id);
    const note = this.current.get(id);
    if (!note) throw new Error(`Заметки «${id}» нет в базе`);
    const ru = textSchema.parse(input.ru);
    const en = input.en ? textSchema.parse(input.en) : { title: note.title, body: note.body };
    const ruChanged = ru.title !== note.ru.title || ru.body !== note.ru.body;
    const stale = input.en ? false : ruChanged || Boolean(note.stale);
    return this.put({ ...note, ...this.cleanMeta(input, note), title: en.title, body: en.body, ru, stale }, 'save');
  }

  create(input: NoteDraft & { id?: string; category: string; kind: NoteKind }): NoteDoc {
    const ru = textSchema.parse(input.ru);
    const en = input.en ? textSchema.parse(input.en) : undefined;
    const id = input.id ? slugSchema.parse(input.id) : this.freeId(en?.title);
    if (this.current.get(id) || this.builtin.has(id)) throw new Error(`id «${id}» уже занят`);
    if (!this.categories().some((c) => c.id === input.category)) throw new Error(`Нет категории «${input.category}»`);
    const meta = this.cleanMeta(input, { category: input.category, kind: kindSchema.parse(input.kind), tags: [], links: [], sources: [] });
    return this.put({ id, ...meta, title: (en ?? ru).title, body: (en ?? ru).body, ru, stale: !en }, 'create');
  }

  remove(id: string): void {
    const note = this.current.get(slugSchema.parse(id));
    if (!note) throw new Error(`Заметки «${id}» нет в базе`);
    this.snapshot(note, 'remove');
    this.drop(note);
    if (this.builtin.has(id)) this.writeMeta(id, { removed: true });
    this.changed();
  }

  /** Вернуть встроенный вариант: и после правки, и после скрытия. */
  reset(id: string): NoteDoc {
    const original = this.builtin.get(slugSchema.parse(id));
    if (!original) throw new Error('У этой заметки нет встроенного варианта');
    const note = this.current.get(id);
    if (note) {
      this.snapshot(note, 'reset');
      this.drop(note);
    }
    rmSync(join(this.overlayDir, 'meta', `${id}.json`), { force: true });
    this.changed();
    return this.doc(id)!;
  }

  /** Правленые и свои заметки, свежие сверху. */
  changedNotes(): ChangedNote[] {
    return this.current.notes.flatMap(({ id, ru }) => {
      const { origin, stale, baseChanged } = this.doc(id)!;
      if (origin === 'builtin') return [];
      // Имя версии начинается со времени записи, читать сами версии не нужно.
      const dir = join(this.overlayDir, 'history', id);
      const last = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort().at(-1) : undefined;
      return [{ id, title: ru.title, origin, stale, baseChanged, at: last ? Number(last.slice(0, 13)) : 0 }];
    }).sort((a, b) => b.at - a.at);
  }

  removed(): { id: string; title: string }[] {
    return [...this.builtin.values()].filter((n) => !this.current.get(n.id)).map((n) => ({ id: n.id, title: n.ru.title }));
  }

  versions(id: string): NoteVersionInfo[] {
    const dir = join(this.overlayDir, 'history', slugSchema.parse(id));
    if (!existsSync(dir)) return [];
    return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().reverse().flatMap((f) => {
      const v = readJson<NoteVersion | null>(join(dir, f), null);
      return v ? [{ versionId: v.versionId, at: v.at, title: v.title, action: v.action }] : [];
    });
  }

  version(id: string, versionId: string): NoteVersion {
    if (!VERSION_ID.test(versionId)) throw new Error('Нет такой версии');
    const v = readJson<NoteVersion | null>(join(this.overlayDir, 'history', slugSchema.parse(id), `${versionId}.json`), null);
    if (!v) throw new Error('Нет такой версии');
    return v;
  }

  restore(id: string, versionId: string): NoteDoc {
    const v = this.version(id, versionId);
    const current = this.current.get(id);
    if (current) this.drop(current);
    return this.put({ id, ...metaOf(v), title: v.en.title, body: v.en.body, ru: v.ru, stale: v.stale }, 'restore');
  }

  proposals(): NoteProposal[] {
    const dir = join(this.overlayDir, 'proposals');
    if (!existsSync(dir)) return [];
    return readdirSync(dir).filter((f) => f.endsWith('.json'))
      .flatMap((f) => readJson<NoteProposal | null>(join(dir, f), null) ?? [])
      .sort((a, b) => a.createdAt - b.createdAt);
  }

  /** Предложение агента. В базу ничего не пишет. */
  propose(raw: unknown, agentId: string): NoteProposal {
    const p = proposalSchema.parse(raw);
    const note = this.refresh().get(p.noteId);
    if (!note && this.builtin.has(p.noteId)) throw new Error(`Заметка «${p.noteId}» скрыта человеком, предложения к ней не принимаются`);
    if (!p.ru && !p.en) throw new Error('Нужен текст: ru, en или оба');
    if (!note && (!p.category || !p.kind)) throw new Error('Для новой заметки нужны category и kind');
    const category = note?.category ?? p.category!;
    if (!this.categories().some((c) => c.id === category)) throw new Error(`Нет категории «${category}»`);
    if (this.proposals().length >= MAX_PROPOSALS) throw new Error('Очередь предложений полна: человек ещё не разобрал прошлые');
    const proposal: NoteProposal = {
      id: randomUUID(), createdAt: Date.now(), agentId: agentId.slice(0, 100), type: note ? 'edit' : 'new', noteId: p.noteId,
      meta: {
        category, kind: p.kind ?? note!.kind, tags: p.tags ?? note?.tags ?? [], links: p.links ?? note?.links ?? [], sources: p.sources ?? note?.sources ?? [],
      },
      ru: p.ru, en: p.en, reason: p.reason,
    };
    write(join(this.overlayDir, 'proposals', `${proposal.id}.json`), JSON.stringify(proposal, null, 2));
    return proposal;
  }

  accept(proposalId: string, edits: { ru?: LangText; en?: LangText } = {}): NoteDoc {
    const p = this.proposals().find((x) => x.id === proposalId);
    if (!p) throw new Error('Предложение уже разобрано');
    const ru = edits.ru ?? p.ru;
    const en = edits.en ?? p.en;
    const exists = Boolean(this.current.get(p.noteId));
    if (p.type === 'new' && exists) throw new Error(`Заметка «${p.noteId}» уже появилась в базе`);
    let doc: NoteDoc;
    if (exists) {
      const note = this.current.get(p.noteId)!;
      if (!ru) throw new Error('Агент прислал только английский: добавьте русский текст');
      if (note.category !== p.meta.category) throw new Error('Заметка переехала в другую категорию, предложение устарело');
      doc = this.save({ id: p.noteId, ...p.meta, ru, en });
    } else {
      doc = this.create({ id: p.noteId, ...p.meta, ru: ru ?? en!, en });
    }
    this.reject(proposalId);
    return doc;
  }

  reject(proposalId: string): void {
    if (!z.uuid().safeParse(proposalId).success) throw new Error('Нет такого предложения');
    rmSync(join(this.overlayDir, 'proposals', `${proposalId}.json`), { force: true });
  }

  private cleanMeta(input: Partial<NoteMeta>, fallback: NoteMeta): NoteMeta {
    const parsed = z.object(metaShape).parse({ tags: input.tags, links: input.links, sources: input.sources });
    return {
      category: fallback.category,
      kind: input.kind ? kindSchema.parse(input.kind) : fallback.kind,
      tags: parsed.tags ?? fallback.tags, links: parsed.links ?? fallback.links, sources: parsed.sources ?? fallback.sources,
    };
  }

  private freeId(title = ''): string {
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '');
    if (slug && !this.current.get(slug) && !this.builtin.has(slug)) return slug;
    return `note-${randomUUID().slice(0, 8)}`;
  }

  private file(note: Note, ext: 'md' | 'ru.md'): string {
    return join(this.overlayDir, 'notes', note.category, `${note.id}.${ext}`);
  }

  private put(note: Note, action: NoteVersion['action']): NoteDoc {
    const list = (v: string[]) => JSON.stringify(v);
    write(this.file(note, 'ru.md'), `---\ntitle: ${JSON.stringify(note.ru.title)}\n---\n\n${note.ru.body}\n`);
    write(this.file(note, 'md'), `---\nid: ${note.id}\ntitle: ${JSON.stringify(note.title)}\ncategory: ${note.category}\nkind: ${note.kind}\ntags: ${list(note.tags)}\nlinks: ${list(note.links)}\nsources: ${list(note.sources)}\n---\n\n${note.body}\n`);
    const original = this.builtin.get(note.id);
    this.writeMeta(note.id, { stale: note.stale || undefined, baseHash: original && hashNote(original) });
    this.snapshot(note, action);
    this.changed();
    return this.doc(note.id)!;
  }

  private drop(note: Note): void {
    rmSync(this.file(note, 'md'), { force: true });
    rmSync(this.file(note, 'ru.md'), { force: true });
    rmSync(join(this.overlayDir, 'meta', `${note.id}.json`), { force: true });
  }

  private snapshot(note: Note, action: NoteVersion['action']): void {
    const at = Date.now();
    const versionId = `${at}-${randomUUID().slice(0, 8)}`;
    const version: NoteVersion = { versionId, at, action, title: note.ru.title, ...metaOf(note), ...langs(note), stale: Boolean(note.stale) };
    write(join(this.overlayDir, 'history', note.id, `${versionId}.json`), JSON.stringify(version));
  }

  private readMeta(id: string): Meta { return readJson<Meta>(join(this.overlayDir, 'meta', `${id}.json`), {}); }
  private writeMeta(id: string, meta: Meta): void { write(join(this.overlayDir, 'meta', `${id}.json`), JSON.stringify(meta)); }

  private readStamp(): number {
    try { return statSync(join(this.overlayDir, 'stamp')).mtimeMs; } catch { return 0; }
  }

  private changed(): void {
    write(join(this.overlayDir, 'stamp'), randomUUID());
    this.reload();
  }
}
