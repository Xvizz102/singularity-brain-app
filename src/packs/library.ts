import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import type { PackDiff, PackInfo, RepoPreview } from '../shared/packs';
import { parseSkill } from '../skills/format';
import type { SkillStore } from '../skills/store';
import { safePath, type Entry } from './archive';
import { detect, keepText, type Detected } from './detect';
import { snapshot, type Snapshot } from './github';
import { sha256, type Fetch } from './net';

export interface Source { file: string; line: number; quote: string }
export interface Claim { text: string; sources: Source[] }
export interface PackNote { id: string; title: string; kind: 'what' | 'when' | 'install' | 'recipe' | 'mistake' | 'version'; claims: Claim[]; stale?: boolean }
export interface Pack {
  id: string; name: string; url: string; commit: string; hash: string; size: number;
  found: Detected; files: Record<string, string>; skippedLinks: string[];
  /** Пусто: во всех проектах. */
  projects: string[] | null;
  /** Скрипты из скиллов набора человек разрешил читать и предлагать. */
  scriptsAllowed: boolean;
  updatedAt: number;
}
export type Preview = RepoPreview;
export type Diff = PackDiff;

const ID = /^[0-9a-f-]{36}$/;
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

export class PackLibrary {
  private staged = new Map<string, Snapshot>();
  constructor(private dir: string, private skills: SkillStore, private fetcher?: Fetch) {}

  private path(id: string, ...rest: string[]): string {
    if (!ID.test(id)) throw new Error('Неверный id набора');
    return join(this.dir, id, ...rest);
  }
  private save(pack: Pack): Pack { writeFileSync(this.path(pack.id, 'pack.json'), JSON.stringify(pack), { mode: 0o600 }); return pack; }

  info({ files, hash, skippedLinks, ...pack }: Pack): PackInfo { return { ...pack, files: Object.keys(files).length }; }

  list(projectId?: string): Pack[] {
    if (!existsSync(this.dir)) return [];
    return readdirSync(this.dir).filter((id) => ID.test(id) && existsSync(this.path(id, 'pack.json')))
      .map((id) => this.get(id))
      .filter((p) => !projectId || !p.projects || p.projects.includes(projectId));
  }
  get(id: string): Pack { return JSON.parse(readFileSync(this.path(id, 'pack.json'), 'utf8')) as Pack; }

  /** Скачать и показать, что внутри. В библиотеку ничего не попадает, пока не вызван add. */
  async preview(url: string): Promise<Preview> {
    const snap = await snapshot(url, keepText, this.fetcher);
    const staged = randomUUID();
    // Несколько предпросмотров могут идти разом (экран и агент), но память не растёт.
    this.staged.set(staged, snap);
    for (const old of [...this.staged.keys()].slice(0, -3)) this.staged.delete(old);
    const found = detect(snap.entries);
    return {
      staged, name: snap.repo, url: snap.url, commit: snap.commit, license: found.license,
      size: snap.total, files: snap.entries.length, found, skippedLinks: snap.skippedLinks.length,
    };
  }

  private writeFiles(root: string, entries: Entry[]): Record<string, string> {
    const files: Record<string, string> = {};
    for (const e of entries) {
      if (!e.data || e.data.includes(0)) continue;
      const path = safePath(e.path);
      const target = join(root, ...path.split('/'));
      mkdirSync(dirname(target), { recursive: true });
      // Без бита исполнения: файлы набора это данные.
      writeFileSync(target, e.data, { mode: 0o600 });
      files[path] = sha256(e.data);
    }
    return files;
  }

  /** activate: человек сам нажал «добавить» и видел список, значит скиллы включаются сразу. */
  add(staged: string, activate: boolean): Pack {
    const snap = this.staged.get(staged);
    if (!snap) throw new Error('Предпросмотр устарел, откройте репозиторий заново');
    this.staged.delete(staged);
    const id = randomUUID();
    mkdirSync(this.path(id, 'files'), { recursive: true });
    const pack: Pack = {
      id, name: snap.repo, url: snap.url, commit: snap.commit, hash: snap.hash, size: snap.total,
      found: detect(snap.entries), files: this.writeFiles(this.path(id, 'files'), snap.entries),
      skippedLinks: snap.skippedLinks, projects: null, scriptsAllowed: false, updatedAt: Date.now(),
    };
    this.save(pack);
    this.importSkills(pack, activate);
    return pack;
  }

  private importSkills(pack: Pack, activate: boolean): void {
    const existing = this.skills.list().filter((s) => s.packId === pack.id);
    for (const file of pack.found.skills) {
      try {
        const text = parseSkill(this.read(pack.id, file), posix.basename(posix.dirname(file)));
        const old = existing.find((s) => s.name === text.name);
        if (!old) this.skills.create(text, { origin: 'import', tainted: true, packId: pack.id, active: activate });
        // Изменённый чужой скилл ждёт человека как новая версия.
        else if (this.skills.text(old.id).body !== text.body) void this.skills.propose(old.id, text, `Обновление набора до ${pack.commit.slice(0, 7)}`, true);
      } catch { /* битый SKILL.md или повтор имени: остальное подключается */ }
    }
  }

  read(id: string, file: string): string {
    const path = safePath(file);
    if (!Object.hasOwn(this.get(id).files, path)) throw new Error(`Нет файла «${path}» в наборе`);
    return readFileSync(this.path(id, 'files', ...path.split('/')), 'utf8');
  }

  search(id: string, query: string, limit = 40, skip: string[] = []): { file: string; line: number; text: string }[] {
    const hits: { file: string; line: number; text: string }[] = [];
    const needle = query.toLowerCase();
    for (const file of Object.keys(this.get(id).files).filter((f) => !skip.includes(f))) {
      const lines = this.read(id, file).split('\n');
      for (let i = 0; i < lines.length && hits.length < limit; i++) {
        if (lines[i].toLowerCase().includes(needle)) hits.push({ file, line: i + 1, text: lines[i].trim().slice(0, 200) });
      }
      if (hits.length >= limit) break;
    }
    return hits;
  }

  /** Цитата должна действительно стоять в указанном месте, иначе утверждение не принимается. */
  private verify(id: string, { file, line, quote }: Source): boolean {
    try {
      const lines = this.read(id, file).split('\n');
      const wanted = squash(quote);
      return wanted.length >= 8 && line >= 1 && squash(lines.slice(line - 1, line + 5).join('\n')).includes(wanted);
    } catch {
      return false;
    }
  }

  notes(id: string): PackNote[] {
    try { return JSON.parse(readFileSync(this.path(id, 'notes.json'), 'utf8')) as PackNote[]; } catch { return []; }
  }
  private saveNotes(id: string, notes: PackNote[]): void { writeFileSync(this.path(id, 'notes.json'), JSON.stringify(notes), { mode: 0o600 }); }

  addNote(id: string, note: Omit<PackNote, 'id' | 'stale'>): PackNote {
    if (!note.claims.length) throw new Error('Заметка без утверждений');
    for (const claim of note.claims) {
      if (!claim.sources.length) throw new Error(`Утверждение без источника: «${claim.text.slice(0, 80)}»`);
      for (const s of claim.sources) {
        if (!this.verify(id, s)) throw new Error(`Цитата не найдена: ${s.file}:${s.line}`);
        if (s.quote.length > 300) throw new Error('Цитата длиннее 300 знаков: пиши своими словами');
      }
    }
    const saved: PackNote = { ...note, id: randomUUID() };
    this.saveNotes(id, [...this.notes(id), saved]);
    return saved;
  }

  renderNote(id: string, note: PackNote): string {
    const { url, commit } = this.get(id);
    const link = (s: Source) => `[${s.file}:${s.line}](${url}/blob/${commit}/${s.file.split('/').map(encodeURIComponent).join('/')}#L${s.line})`;
    return `# ${note.title}\n\n${note.claims.map((c) => `- ${c.text} (${c.sources.map(link).join(', ')})`).join('\n')}\n`;
  }

  /** Обновление в два шага: сначала разница, потом apply. */
  async checkUpdate(id: string): Promise<{ preview: Preview; diff: Diff } | null> {
    const pack = this.get(id);
    const preview = await this.preview(pack.url);
    if (preview.commit === pack.commit) return null;
    const snap = this.staged.get(preview.staged)!;
    const next = new Map(snap.entries.filter((e) => e.data && !e.data.includes(0)).map((e) => [e.path, sha256(e.data!)]));
    const changed = Object.keys(pack.files).filter((f) => next.has(f) && next.get(f) !== pack.files[f]);
    const removed = Object.keys(pack.files).filter((f) => !next.has(f));
    const touched = new Set([...changed, ...removed]);
    return {
      preview,
      diff: {
        added: [...next.keys()].filter((f) => !Object.hasOwn(pack.files, f)), removed, changed,
        staleNotes: this.notes(id).filter((n) => n.claims.some((c) => c.sources.some((s) => touched.has(s.file)))).map((n) => n.title),
      },
    };
  }

  applyUpdate(id: string, staged: string): Pack {
    const snap = this.staged.get(staged);
    const pack = this.get(id);
    if (!snap || snap.url !== pack.url) throw new Error('Предпросмотр устарел, проверьте обновление заново');
    this.staged.delete(staged);
    const next = this.path(id, 'files.next');
    rmSync(next, { recursive: true, force: true });
    mkdirSync(next, { recursive: true });
    const files = this.writeFiles(next, snap.entries);
    rmSync(this.path(id, 'files'), { recursive: true, force: true });
    renameSync(next, this.path(id, 'files'));
    // Новые скрипты человек не видел: согласие сбрасывается.
    const updated = this.save({ ...pack, commit: snap.commit, hash: snap.hash, size: snap.total, found: detect(snap.entries), files, scriptsAllowed: false, updatedAt: Date.now() });
    this.saveNotes(id, this.notes(id).map((n) => ({ ...n, stale: !n.claims.every((c) => c.sources.every((s) => this.verify(id, s))) })));
    this.importSkills(updated, false);
    return updated;
  }

  setProjects(id: string, projects: string[] | null): Pack { return this.save({ ...this.get(id), projects }); }
  allowScripts(id: string, value: boolean): Pack { return this.save({ ...this.get(id), scriptsAllowed: value }); }
  remove(id: string): void {
    this.get(id);
    for (const skill of this.skills.list()) if (skill.packId === id) this.skills.remove(skill.id);
    rmSync(this.path(id), { recursive: true, force: true });
  }
}
