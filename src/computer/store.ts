/** Настройки набора, выданные «всегда» папки, журнал и данные для отката. Всё в папке данных приложения. */
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { readText, writeText } from '../agents/files';
import type { Id } from '../shared/agents';
import type { ComputerAction, ComputerGrant, ComputerUndo } from '../shared/computer';
import { resolveAnywhere, type PathEnv } from './policy';

type Change =
  | { kind: 'write'; projectId: Id; path: string; before: string | null; after: string }
  | { kind: 'move'; projectId: Id; path: string; from: string }
  | { kind: 'trash'; projectId: Id; path: string; before: string };
type Saved = Change & { id: Id; at: number; reverted?: boolean };

interface State { enabled: Id[]; grants: Record<Id, ComputerGrant[]> }

const MAX_LOG = 2_000_000;
const MAX_UNDO = 100;

export class ComputerStore {
  private state: State;

  constructor(private dir: string) {
    mkdirSync(dir, { recursive: true });
    this.state = this.read<State>('state.json', { enabled: [], grants: {} });
  }

  enabled(projectId: Id): boolean { return this.state.enabled.includes(projectId); }
  grants(projectId: Id): ComputerGrant[] { return this.state.grants[projectId] ?? []; }

  setEnabled(projectId: Id, on: boolean): void {
    this.state.enabled = this.state.enabled.filter((id) => id !== projectId);
    if (on) this.state.enabled.push(projectId);
    this.write('state.json', this.state);
  }

  grant(projectId: Id, grant: ComputerGrant): void {
    this.state.grants[projectId] = [...this.grants(projectId).filter((g) => g.root !== grant.root), grant];
    this.write('state.json', this.state);
  }

  revoke(projectId: Id, root: string): void {
    this.state.grants[projectId] = this.grants(projectId).filter((g) => g.root !== root);
    this.write('state.json', this.state);
  }

  log(action: ComputerAction): void {
    const file = join(this.dir, 'log.jsonl');
    // Две части: текущая и предыдущая.
    if (existsSync(file) && statSync(file).size > MAX_LOG) renameSync(file, `${file}.1`);
    appendFileSync(file, `${JSON.stringify(action)}\n`, { mode: 0o600 });
  }

  actions(projectId: Id, limit = 200): ComputerAction[] {
    const file = join(this.dir, 'log.jsonl');
    if (!existsSync(file)) return [];
    return readFileSync(file, 'utf8').split('\n').flatMap((line) => {
      try {
        const action = JSON.parse(line) as ComputerAction;
        return action.projectId === projectId ? [action] : [];
      } catch { return []; }
    }).slice(-limit);
  }

  saveUndo(change: Change): void {
    const all = this.read<Saved[]>('undo.json', []);
    all.push({ ...change, id: randomUUID(), at: Date.now() });
    this.write('undo.json', all.slice(-MAX_UNDO));
  }

  undos(projectId: Id): ComputerUndo[] {
    return this.read<Saved[]>('undo.json', []).filter((s) => s.projectId === projectId)
      .map(({ id, at, kind, path, reverted }) => ({ id, at, kind, path, reverted }));
  }

  /** Откат человеком. Возможен, пока на месте то, что оставил агент. */
  revert(env: PathEnv, projectId: Id, id: Id): void {
    const all = this.read<Saved[]>('undo.json', []);
    const c = all.find((s) => s.id === id && s.projectId === projectId);
    if (!c) throw new Error('[not-found] Правки нет');
    if (c.reverted) return;
    const changed = () => new Error('[edit-changed] Файл изменился после этого действия');
    const path = resolveAnywhere(env, c.path, true);
    if (c.kind === 'write') {
      if (readText(path) !== c.after) throw changed();
      if (c.before === null) rmSync(path);
      else writeText(path, c.before);
    } else if (c.kind === 'move') {
      const from = resolveAnywhere(env, c.from, true);
      if (!existsSync(path) || existsSync(from)) throw changed();
      mkdirSync(dirname(from), { recursive: true });
      renameSync(path, from);
    } else {
      if (existsSync(path)) throw changed();
      writeText(path, c.before);
    }
    c.reverted = true;
    this.write('undo.json', all);
  }

  private read<T>(name: string, fallback: T): T {
    try { return JSON.parse(readFileSync(join(this.dir, name), 'utf8')) as T; } catch { return fallback; }
  }

  private write(name: string, value: unknown): void {
    const file = join(this.dir, name);
    writeFileSync(`${file}.tmp`, JSON.stringify(value), { mode: 0o600 });
    renameSync(`${file}.tmp`, file);
  }
}
