/**
 * Слои базы: встроенное дерево только читается, правки человека лежат в overlay поверх него и переживают обновления.
 * overlay/skills/<ветка>/<имя>/SKILL.md, meta/<ключ>.json, history/<ключ>/<версия>.json, proposals/<uuid>.json.
 */
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { z } from 'zod';
import type { ChangedNote, NoteDoc, NoteProposal, NoteVersion, NoteVersionInfo } from '../shared/knowledge-ipc';
import { KnowledgeBase } from './base';
import { BRANCHES, checkSkill, loadSkills, loadTree, readSkill, SKILL_ID, type Skill, type Tree } from './tree';

const VERSION_ID = /^\d{13}-[0-9a-f]{8}$/;
export const MAX_PROPOSALS = 100;

export const skillIdSchema = z.string().max(120).regex(SKILL_ID, 'id: ветка/имя из a-z, 0-9 и дефисов');
export const skillTextSchema = z.string().trim().min(1).max(40_000);

export const proposalSchema = z.object({
  id: skillIdSchema.describe('branch/skill-name. A new id creates a skill, an existing one replaces it'),
  text: skillTextSchema.describe('The whole SKILL.md in English, with frontmatter (id, name, description, branch, inputs, sources)'),
  reason: z.string().trim().min(1).max(1000).describe('Why this should be in the base'),
});

/** Где лежат правки для этой папки базы. */
export function overlayKey(chosenDir: string | undefined): string {
  return chosenDir ? createHash('sha256').update(resolve(chosenDir)).digest('hex').slice(0, 12) : 'builtin';
}

interface Meta { baseHash?: string; removed?: boolean }

const hash = (text: string): string => createHash('sha256').update(text).digest('hex');
const key = (id: string): string => id.replace('/', '__');

function readJson<T>(path: string, fallback: T): T {
  try { return JSON.parse(readFileSync(path, 'utf8')) as T; } catch { return fallback; }
}

/** Через временный файл: прерванная запись не оставит половину скилла. */
function write(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(`${path}.tmp`, text);
  renameSync(`${path}.tmp`, path);
}

/** Бросает, если текст не читается как SKILL.md с этим id. Пределы не блокируют: они в issues. */
function parse(id: string, text: string): Skill {
  const [branch, name] = skillIdSchema.parse(id).split('/');
  if (!(BRANCHES as readonly string[]).includes(branch)) throw new Error(`Нет ветки «${branch}»`);
  const skill = readSkill(id, skillTextSchema.parse(text));
  if (skill.name !== name) throw new Error(`name во frontmatter должен быть «${name}»`);
  return skill;
}

export class KnowledgeStore {
  private builtin = new Map<string, Skill>();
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
    const tree: Tree = !this.required && !existsSync(this.baseDir) ? { index: '', branches: [], skills: [], errors: [] } : loadTree(this.baseDir);
    this.builtin = new Map(tree.skills.map((s) => [s.id, s]));
    const errors = [...tree.errors];
    const merged = new Map(this.builtin);
    for (const id of this.builtin.keys()) if (this.readMeta(id).removed) merged.delete(id);
    const own: string[] = [];
    for (const skill of loadSkills(join(this.overlayDir, 'skills'), own)) {
      if (this.readMeta(skill.id).removed) continue;
      // references есть только у встроенного: человек правит SKILL.md.
      merged.set(skill.id, readSkill(skill.id, skill.text, this.builtin.get(skill.id)?.references));
    }
    errors.push(...own.map((e) => `правки: ${e}`));
    const skills = [...merged.values()].sort((a, b) => a.id.localeCompare(b.id));
    const known = new Set(tree.branches.map((b) => b.id));
    const added = [...new Set(skills.map((s) => s.branch))].filter((b) => !known.has(b)).map((id) => ({ id, index: '' }));
    // Индекс ветки дополняется строками о своих скиллах, чтобы route и модель их видели.
    const branches = [...tree.branches, ...added].map((b) => {
      const extra = skills.filter((s) => s.branch === b.id && !b.index.includes(`\`${s.id}\``)).map((s) => `- ${s.description} → \`${s.id}\``);
      return { ...b, index: [b.index, ...extra].filter(Boolean).join('\n') };
    });
    return (this.current = new KnowledgeBase({ index: tree.index, branches, skills, errors }));
  }

  doc(id: string): NoteDoc | null {
    const skill = this.current.skill(id);
    if (!skill) return null;
    const original = this.builtin.get(id);
    const origin = !original ? 'own' : existsSync(this.file(id)) ? 'edited' : 'builtin';
    const meta = this.readMeta(id);
    const part = ({ id: part, title, tokens }: { id: string; title: string; tokens: number }) => ({ id: part, title, tokens });
    return {
      id, category: skill.branch, name: skill.name, title: skill.title, description: skill.description,
      inputs: skill.inputs, sources: skill.sources, tokens: skill.tokens,
      sections: skill.sections.map((s) => ({ ...part(s), id: `${id}#${s.id}`, body: s.body })),
      references: skill.references.map(part),
      links: this.current.links(id),
      backlinks: this.current.skills.filter((s) => this.current.links(s.id).includes(id)).map((s) => s.id),
      text: skill.text, origin,
      ...(origin === 'edited' ? { original: original!.text } : {}),
      baseChanged: origin === 'edited' && meta.baseHash !== undefined && meta.baseHash !== hash(original!.text),
      issues: checkSkill(skill),
    };
  }

  categories(): { id: string; title: string; count: number; tokens: number }[] {
    return this.current.categories().map(({ id, title, count, tokens }) => ({ id, title, count, tokens }));
  }

  save(input: { id: string; text: string }): NoteDoc {
    if (!this.current.skill(input.id)) throw new Error(`Скилла «${input.id}» нет в базе`);
    return this.put(parse(input.id, input.text), 'save');
  }

  create(input: { category: string; text: string }): NoteDoc {
    const id = `${input.category}/${readSkill(`${input.category}/x`, skillTextSchema.parse(input.text)).name}`;
    const skill = parse(id, input.text);
    if (this.current.skill(id) || this.builtin.has(id)) throw new Error(`id «${id}» уже занят`);
    return this.put(skill, 'create');
  }

  remove(id: string): void {
    const skill = this.current.skill(skillIdSchema.parse(id));
    if (!skill) throw new Error(`Скилла «${id}» нет в базе`);
    this.snapshot(skill, 'remove');
    this.drop(id);
    if (this.builtin.has(id)) this.writeMeta(id, { removed: true });
    this.changed();
  }

  /** Вернуть встроенный вариант: и после правки, и после скрытия. */
  reset(id: string): NoteDoc {
    if (!this.builtin.has(skillIdSchema.parse(id))) throw new Error('У этого скилла нет встроенного варианта');
    const skill = this.current.skill(id);
    if (skill) this.snapshot(skill, 'reset');
    this.drop(id);
    this.changed();
    return this.doc(id)!;
  }

  /** Правленые и свои скиллы, свежие сверху. */
  changedNotes(): ChangedNote[] {
    return this.current.skills.flatMap(({ id, title }) => {
      const { origin, baseChanged } = this.doc(id)!;
      if (origin === 'builtin') return [];
      return [{ id, title, origin, baseChanged, at: this.versions(id)[0]?.at ?? 0 }];
    }).sort((a, b) => b.at - a.at);
  }

  removed(): { id: string; title: string }[] {
    return [...this.builtin.values()].filter((s) => !this.current.skill(s.id)).map((s) => ({ id: s.id, title: s.title }));
  }

  versions(id: string): NoteVersionInfo[] {
    const dir = join(this.overlayDir, 'history', key(skillIdSchema.parse(id)));
    if (!existsSync(dir)) return [];
    return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().reverse().flatMap((f) => {
      const v = readJson<NoteVersion | null>(join(dir, f), null);
      return v ? [{ versionId: v.versionId, at: v.at, title: v.title, action: v.action }] : [];
    });
  }

  version(id: string, versionId: string): NoteVersion {
    if (!VERSION_ID.test(versionId)) throw new Error('Нет такой версии');
    const v = readJson<NoteVersion | null>(join(this.overlayDir, 'history', key(skillIdSchema.parse(id)), `${versionId}.json`), null);
    if (!v) throw new Error('Нет такой версии');
    return v;
  }

  restore(id: string, versionId: string): NoteDoc {
    return this.put(parse(id, this.version(id, versionId).text), 'restore');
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
    const exists = Boolean(this.refresh().skill(p.id));
    if (!exists && this.builtin.has(p.id)) throw new Error(`Скилл «${p.id}» скрыт человеком, предложения к нему не принимаются`);
    parse(p.id, p.text);
    if (this.proposals().length >= MAX_PROPOSALS) throw new Error('Очередь предложений полна: человек ещё не разобрал прошлые');
    const proposal: NoteProposal = {
      id: randomUUID(), createdAt: Date.now(), agentId: agentId.slice(0, 100), type: exists ? 'edit' : 'new',
      noteId: p.id, text: p.text, reason: p.reason,
    };
    write(join(this.overlayDir, 'proposals', `${proposal.id}.json`), JSON.stringify(proposal, null, 2));
    return proposal;
  }

  accept(proposalId: string, text?: string): NoteDoc {
    const p = this.proposals().find((x) => x.id === proposalId);
    if (!p) throw new Error('Предложение уже разобрано');
    const exists = Boolean(this.current.skill(p.noteId));
    if (p.type === 'new' && exists) throw new Error(`Скилл «${p.noteId}» уже появился в базе`);
    if (p.type === 'edit' && !exists) throw new Error(`Скилла «${p.noteId}» больше нет в базе`);
    const doc = this.put(parse(p.noteId, text ?? p.text), exists ? 'save' : 'create');
    this.reject(proposalId);
    return doc;
  }

  reject(proposalId: string): void {
    if (!z.uuid().safeParse(proposalId).success) throw new Error('Нет такого предложения');
    rmSync(join(this.overlayDir, 'proposals', `${proposalId}.json`), { force: true });
  }

  private file(id: string): string { return join(this.overlayDir, 'skills', id, 'SKILL.md'); }

  private put(skill: Skill, action: NoteVersion['action']): NoteDoc {
    write(this.file(skill.id), skill.text);
    const original = this.builtin.get(skill.id);
    this.writeMeta(skill.id, { baseHash: original && hash(original.text) });
    this.snapshot(skill, action);
    this.changed();
    return this.doc(skill.id)!;
  }

  private drop(id: string): void {
    rmSync(join(this.overlayDir, 'skills', id), { recursive: true, force: true });
    rmSync(join(this.overlayDir, 'meta', `${key(id)}.json`), { force: true });
  }

  private snapshot(skill: Skill, action: NoteVersion['action']): void {
    const at = Date.now();
    const versionId = `${at}-${randomUUID().slice(0, 8)}`;
    const version: NoteVersion = { versionId, at, action, title: skill.title, text: skill.text };
    write(join(this.overlayDir, 'history', key(skill.id), `${versionId}.json`), JSON.stringify(version));
  }

  private readMeta(id: string): Meta { return readJson<Meta>(join(this.overlayDir, 'meta', `${key(id)}.json`), {}); }
  private writeMeta(id: string, meta: Meta): void { write(join(this.overlayDir, 'meta', `${key(id)}.json`), JSON.stringify(meta)); }

  private readStamp(): number {
    try { return statSync(join(this.overlayDir, 'stamp')).mtimeMs; } catch { return 0; }
  }

  private changed(): void {
    write(join(this.overlayDir, 'stamp'), randomUUID());
    this.reload();
  }
}
