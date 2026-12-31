import { existsSync } from 'node:fs';
import MiniSearch from 'minisearch';
import type { Graph, Note, NoteKind } from '../shared/types';
import { term } from './stem';
import { loadTree, tokens, type Skill, type Tree } from './tree';

export const BRANCH_STYLE: Record<string, { title: string; color: string }> = {
  coordinator: { title: 'Координатор', color: '#c084fc' },
  official: { title: 'Официальное', color: '#60a5fa' },
  commercial: { title: 'Коммерция', color: '#34d399' },
  entertainment: { title: 'Развлечения', color: '#f472b6' },
  shared: { title: 'Общее', color: '#fbbf24' },
};

export interface SearchHit { id: string; title: string; category: string; kind: NoteKind; snippet: string }

export interface Route {
  skills: { id: string; why: string; read: string[]; tokens: number }[];
  /** Когда уверенности нет: индекс ветки или корня, модель выбирает сама. */
  index?: string;
  next: string;
}

/** Какие разделы нужны по виду работы: проверяющему не нужны шаги. */
const REVIEW = /^\s*(please\s+)?(review|check|audit|verify|critique)\b/i;
const BUILD_SECTIONS = ['inputs', 'steps', 'decisions', 'do-not', 'example', 'done-when'];
const REVIEW_SECTIONS = ['do-not', 'done-when'];

const asNotes = (s: Skill): Note[] => [
  { id: s.id, title: s.title, category: s.branch, kind: 'skill', tags: [], links: [], sources: s.sources, body: s.body },
  ...s.sections.map((p): Note => ({ id: `${s.id}#${p.id}`, title: p.title, category: s.branch, kind: 'section', tags: [], links: [], sources: [], body: p.body })),
];

export class KnowledgeBase {
  private byId: Map<string, Skill>;
  private notes: Map<string, Note>;
  private index: MiniSearch<Skill>;

  constructor(private tree: Tree = { index: '', branches: [], skills: [], errors: [] }) {
    this.byId = new Map(tree.skills.map((s) => [s.id, s]));
    this.notes = new Map(tree.skills.flatMap(asNotes).map((n) => [n.id, n]));
    this.index = new MiniSearch<Skill>({
      fields: ['name', 'description', 'inputs', 'body'],
      extractField: (s, field) => (field === 'inputs' ? s.inputs.join(' ') : s[field as 'id']),
      processTerm: term,
      searchOptions: { boost: { name: 4, description: 3, inputs: 2 }, prefix: true, fuzzy: 0.15 },
    });
    this.index.addAll(tree.skills);
  }

  /** required: папку выбрал человек, и её отсутствие это ошибка. */
  static load(dir: string, required = false): KnowledgeBase {
    return !required && !existsSync(dir) ? new KnowledgeBase() : new KnowledgeBase(loadTree(dir));
  }

  get errors(): string[] { return this.tree.errors; }
  get skills(): Skill[] { return this.tree.skills; }
  skill(id: string): Skill | undefined { return this.byId.get(id); }
  /** Скилл или его раздел в том виде, в каком его показывает приложение. */
  get(id: string): Note | undefined { return this.notes.get(id); }

  /** Скиллы, которые этот упоминает в тексте. */
  links(id: string): string[] {
    const body = this.byId.get(id)?.body ?? '';
    return this.tree.skills.filter((s) => s.id !== id && body.includes(`\`${s.id}\``)).map((s) => s.id);
  }

  categories(): { id: string; title: string; color: string; count: number; tokens: number }[] {
    return this.tree.branches.map(({ id }) => {
      const skills = this.tree.skills.filter((s) => s.branch === id);
      return { id, ...BRANCH_STYLE[id], count: skills.length, tokens: skills.reduce((sum, s) => sum + s.tokens, 0) };
    });
  }

  /** Ветка → скилл → раздел. */
  graph(): Graph {
    const nodes = [...this.notes.values()].map(({ id, title, category, kind }) => ({ id, title, category, kind }));
    const edges = this.tree.skills.flatMap((s) => [
      ...s.sections.map((p) => ({ from: s.id, to: `${s.id}#${p.id}` })),
      ...this.links(s.id).map((to) => ({ from: s.id, to })),
    ]);
    return { center: { id: 'center', title: 'Singularity Brain' }, categories: this.categories(), nodes, edges };
  }

  search(query: string, limit = 10): SearchHit[] {
    return this.index.search(query.slice(0, 500)).slice(0, limit).map((r) => {
      const s = this.byId.get(r.id as string)!;
      return { id: s.id, title: s.title, category: s.branch, kind: 'skill', snippet: s.description.slice(0, 200) };
    });
  }

  /** Выбор скилла под задачу без вызова модели. */
  route(task: string): Route {
    const sections = REVIEW.test(task) ? REVIEW_SECTIONS : BUILD_SECTIONS;
    // Уверенность даёт только то, что сказано в названии, описании и inputs: в теле слова слишком общие.
    const found = this.index.search(task.slice(0, 500)).map((r) => ({
      score: r.score,
      skill: this.byId.get(r.id as string)!,
      strong: Object.entries(r.match).filter(([, fields]) => fields.some((f) => f !== 'body')).map(([word]) => word),
    }));
    const top = found[0];
    const sure = top && (top.strong.length >= 2 || (top.strong.length === 1 && top.score >= 1.5 * (found[1]?.score ?? 0)));
    if (!sure) {
      const branch = top && this.tree.branches.find((b) => b.id === top.skill.branch);
      return {
        skills: [],
        index: branch ? `${this.tree.index}\n\n${branch.index}` : this.tree.index,
        next: 'No confident match. Pick a skill id from the index and call read_skill, or call route again with the task in plain English.',
      };
    }
    return {
      skills: found.filter((f) => f === top || (f.strong.length >= 2 && f.score >= 0.6 * top.score)).slice(0, 3).map(({ skill, strong }) => {
        const read = skill.sections.filter((p) => sections.includes(p.id));
        return { id: skill.id, why: `matches: ${strong.join(', ')}`, read: read.map((p) => p.id), tokens: read.reduce((sum, p) => sum + p.tokens, 0) };
      }),
      next: 'Call read_skill(id, sections). Omit sections to read the whole skill.',
    };
  }

  /**
   * Тело скилла или названные разделы и references. seen: что уже отдано в этом ходу,
   * повтор возвращает одну строку.
   */
  read(id: string, wanted: string[] | undefined, seen?: Set<string>): { text: string; ids: string[] } | { error: string } {
    const skill = this.byId.get(id);
    if (!skill) return { error: `No skill «${id}». Call route(task) to get ids.` };
    const parts = [...skill.sections, ...skill.references];
    const names = wanted?.length ? wanted : skill.sections.map((s) => s.id);
    const unknown = names.filter((n) => !parts.some((p) => p.id === n));
    if (unknown.length) return { error: `No section ${unknown.join(', ')} in ${id}. Available: ${parts.map((p) => p.id).join(', ')}` };
    const picked = parts.filter((p) => names.includes(p.id));
    const fresh = picked.filter((p) => !seen?.has(`${id}#${p.id}`));
    if (!fresh.length) return { text: `already read: ${id} ${names.join(', ')}`, ids: [] };
    for (const p of fresh) seen?.add(`${id}#${p.id}`);
    const rest = parts.filter((p) => !names.includes(p.id) && !seen?.has(`${id}#${p.id}`));
    const header = [
      `Read ${id}: ${fresh.map((p) => p.id).join(', ')} (~${fresh.reduce((sum, p) => sum + p.tokens, 0)} tokens).`,
      rest.length ? `Not read: ${rest.map((p) => `${p.id} (~${p.tokens})`).join(', ')}.` : 'Nothing else in this skill.',
    ].join(' ');
    // Без разделов отдаётся всё тело, вместе с вводной до первого заголовка.
    const body = !wanted?.length && fresh.length === picked.length ? skill.body : fresh.map((p) => p.body).join('\n\n');
    return { text: `${header}\n\n${body}`, ids: [id, ...fresh.filter((p) => !p.id.startsWith('references/')).map((p) => `${id}#${p.id}`)] };
  }
}

export { tokens };
