import { existsSync } from 'node:fs';
import MiniSearch from 'minisearch';
import type { Graph, Note, NoteKind } from '../shared/types';
import { loadKnowledge, type CategoryMeta } from './load';
import { normalize, stem } from './stem';

const COLORS = ['#c084fc', '#60a5fa', '#34d399', '#f472b6', '#fbbf24', '#22d3ee', '#fb7185', '#a3e635', '#818cf8', '#f97316'];

export const categoryTitle = (id: string): string => {
  const words = id.replace(/^\d+-/, '').replaceAll('-', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** en: для моделей, ru: для человека. */
export type Lang = 'en' | 'ru';

export interface SearchHit { id: string; title: string; category: string; kind: NoteKind; snippet: string }

export class KnowledgeBase {
  private byId: Map<string, Note>;
  private index: MiniSearch<Note>;

  constructor(readonly notes: Note[], readonly errors: string[] = [], private meta: CategoryMeta = {}) {
    this.byId = new Map(notes.map((n) => [n.id, n]));
    this.index = new MiniSearch<Note>({
      fields: ['title', 'titleRu', 'tags', 'body', 'bodyRu'],
      extractField: (n, field) => (field === 'titleRu' ? n.ru.title : field === 'bodyRu' ? n.ru.body : n[field as 'id']),
      processTerm: (term) => stem(normalize(term)),
      searchOptions: { boost: { title: 4, titleRu: 4, tags: 3 }, prefix: true, fuzzy: 0.15 },
    });
    this.index.addAll(notes);
  }

  /** required: папку выбрал человек, и её отсутствие это ошибка. Встроенной пустой папки установщик не кладёт. */
  static load(dir: string, required = false): KnowledgeBase {
    if (!required && !existsSync(dir)) return new KnowledgeBase([]);
    const { notes, errors, categories } = loadKnowledge(dir);
    return new KnowledgeBase(notes, errors, categories);
  }

  get(id: string): Note | undefined { return this.byId.get(id); }

  categories(lang: Lang = 'en'): { id: string; title: string; color: string; count: number }[] {
    const counts = new Map<string, number>();
    for (const n of this.notes) counts.set(n.category, (counts.get(n.category) ?? 0) + 1);
    return [...counts.keys()].sort().map((id, i) => ({
      id, title: (lang === 'ru' ? this.meta[id]?.titleRu : undefined) ?? this.meta[id]?.title ?? categoryTitle(id), color: this.meta[id]?.color ?? COLORS[i % COLORS.length], count: counts.get(id)!,
    }));
  }

  /** Граф видит только человек, поэтому названия русские. */
  graph(): Graph {
    const edges = new Map<string, { from: string; to: string }>();
    for (const n of this.notes) {
      for (const to of n.links) {
        if (to === n.id || !this.byId.has(to)) continue;
        edges.set([n.id, to].sort().join(' '), { from: n.id, to });
      }
    }
    return {
      center: { id: 'center', title: 'Singularity Brain' },
      categories: this.categories('ru'),
      nodes: this.notes.map(({ id, ru, category, kind }) => ({ id, title: ru.title, category, kind })),
      edges: [...edges.values()],
    };
  }

  search(query: string, opts: { limit?: number; kind?: NoteKind; category?: string; lang?: Lang } = {}): SearchHit[] {
    const hits: SearchHit[] = [];
    for (const result of this.index.search(query.slice(0, 500))) {
      const n = this.byId.get(result.id as string)!;
      if (opts.kind && n.kind !== opts.kind) continue;
      if (opts.category && n.category !== opts.category) continue;
      const text = opts.lang === 'ru' ? n.ru : n;
      hits.push({ id: n.id, title: text.title, category: n.category, kind: n.kind, snippet: text.body.replace(/\s+/g, ' ').slice(0, 200) });
      if (hits.length >= (opts.limit ?? 10)) break;
    }
    return hits;
  }
}
