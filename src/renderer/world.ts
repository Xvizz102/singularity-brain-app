import type { AgentEvent, AgentInfo, AgentState, Approval, FileEdit, Id, Project, Usage } from '../shared/agents';
import type { ErrorKind, ToolStep } from '../shared/types';

/** Ответ, который ещё пишется: в историю он попадёт, когда агент закончит ход. */
export interface Live { text: string; steps: ToolStep[] }
export interface Failure { kind: ErrorKind; message: string }
/** list: проекты, агенты, запросы. live: текст и шаги агента. turn: ход начался или закончился, историю пора перечитать. */
export type Change = { type: 'list' } | { type: 'live'; agentId: Id } | { type: 'turn'; agentId: Id } | { type: 'edits'; projectId: Id };

const RANK: Record<AgentState, number> = { needs_you: 0, working: 1, failed: 2, stopped: 2, idle: 2, done: 2 };
const busy = (state: AgentState | undefined) => state === 'working' || state === 'needs_you';

/** Всё, что страница знает о проектах и агентах. Без DOM: события приходят из главного процесса, экраны подписываются. */
export class World {
  projects: Project[] = [];
  agents = new Map<Id, AgentInfo>();
  approvals = new Map<Id, Approval>();
  live = new Map<Id, Live>();
  failures = new Map<Id, Failure>();
  /** Когда агент начал текущий ход: из этого считается время работы. */
  since = new Map<Id, number>();
  private listeners = new Set<(change: Change) => void>();

  /** seen: до какого времени человек видел каждый тред. Ключ «*»: всё, что было до первого запуска. */
  constructor(private seen: Record<Id, number> = {}, private onSeen: (seen: Record<Id, number>) => void = () => {}) {}

  on(listener: (change: Change) => void): void { this.listeners.add(listener); }
  private emit(change: Change): void { for (const f of this.listeners) f(change); }

  load(projects: Project[], agents: AgentInfo[], approvals: Approval[] = []): void {
    this.projects = projects;
    this.agents = new Map(agents.map((a) => [a.id, a]));
    this.approvals = new Map(approvals.map((a) => [a.id, a]));
    for (const a of agents) if (busy(a.state)) this.since.set(a.id, this.since.get(a.id) ?? a.updatedAt);
    this.emit({ type: 'list' });
  }

  setProject(project: Project): void {
    const i = this.projects.findIndex((p) => p.id === project.id);
    if (i < 0) this.projects = [...this.projects, project];
    else this.projects[i] = project;
    this.emit({ type: 'list' });
  }

  addAgents(agents: AgentInfo[]): void {
    for (const a of agents) this.agents.set(a.id, a);
    this.emit({ type: 'list' });
  }

  removeProject(id: Id): void {
    this.projects = this.projects.filter((p) => p.id !== id);
    for (const a of this.agents.values()) if (a.projectId === id) this.forget(a.id);
    this.emit({ type: 'list' });
  }

  removeAgent(id: Id): void {
    for (const a of [this.agents.get(id), ...this.under(id)]) if (a) this.forget(a.id);
    this.emit({ type: 'list' });
  }

  private forget(id: Id): void {
    for (const map of [this.agents, this.live, this.failures, this.since]) map.delete(id);
    for (const a of this.approvals.values()) if (a.agentId === id) this.approvals.delete(a.id);
  }

  apply(e: AgentEvent): void {
    switch (e.type) {
      case 'agent': {
        const before = this.agents.get(e.agent.id)?.state;
        this.agents.set(e.agent.id, e.agent);
        if (busy(e.agent.state) && !busy(before)) { this.since.set(e.agent.id, Date.now()); this.failures.delete(e.agent.id); }
        if (!busy(e.agent.state)) this.since.delete(e.agent.id);
        this.emit({ type: 'list' });
        // Без запроса разрешения «ждёт вас» значит, что агент задал вопрос и закончил ход.
        const asked = e.agent.state === 'needs_you' && !this.approvalOf(e.agent.id);
        if (busy(before) && (asked ? before !== 'needs_you' : !busy(e.agent.state))) { this.live.delete(e.agent.id); this.emit({ type: 'turn', agentId: e.agent.id }); }
        return;
      }
      case 'turn': this.live.delete(e.agentId); return this.emit({ type: 'turn', agentId: e.agentId });
      case 'text': this.turn(e.agentId).text += e.delta; return this.emit({ type: 'live', agentId: e.agentId });
      case 'tool': this.turn(e.agentId).steps[e.index] = e.step; return this.emit({ type: 'live', agentId: e.agentId });
      case 'approval': this.approvals.set(e.approval.id, e.approval); return this.emit({ type: 'list' });
      case 'approval_done': this.approvals.delete(e.id); return this.emit({ type: 'list' });
      case 'error': this.failures.set(e.agentId, { kind: e.kind, message: e.message }); this.live.delete(e.agentId); return this.emit({ type: 'turn', agentId: e.agentId });
      case 'edit': return this.emit({ type: 'edits', projectId: (e.edit as FileEdit).projectId });
      case 'read': return;
    }
  }

  private turn(id: Id): Live {
    let live = this.live.get(id);
    if (!live) this.live.set(id, (live = { text: '', steps: [] }));
    return live;
  }

  // --- Выборки ---
  project(id: Id | undefined): Project | undefined { return this.projects.find((p) => p.id === id); }
  inProject(id: Id): AgentInfo[] { return [...this.agents.values()].filter((a) => a.projectId === id); }
  coordinator(projectId: Id): AgentInfo | undefined { return this.inProject(projectId).find((a) => a.role === 'coordinator'); }
  /** Дети одного агента: сначала те, кто ждёт человека, потом работающие, потом свежие. */
  children(id: Id): AgentInfo[] { return this.sorted([...this.agents.values()].filter((a) => a.parentId === id)); }
  /** Треды проекта. Родителем может быть координатор, а может никто, если тред создал человек. */
  threads(projectId: Id): AgentInfo[] { return this.sorted(this.inProject(projectId).filter((a) => a.role === 'thread')); }
  under(id: Id): AgentInfo[] { return this.children(id).flatMap((a) => [a, ...this.under(a.id)]); }
  path(id: Id): AgentInfo[] {
    const agent = this.agents.get(id);
    return agent ? [...(agent.parentId ? this.path(agent.parentId) : []), agent] : [];
  }
  private sorted(list: AgentInfo[]): AgentInfo[] {
    return list.sort((a, b) => RANK[a.state] - RANK[b.state] || b.updatedAt - a.updatedAt || b.createdAt - a.createdAt);
  }

  working(projectId?: Id): AgentInfo[] { return this.byState('working', projectId); }
  /** Кто ждёт человека, во всех проектах: первым тот, кто ждёт дольше. */
  waiting(projectId?: Id): AgentInfo[] { return this.byState('needs_you', projectId).sort((a, b) => a.updatedAt - b.updatedAt); }
  private byState(state: AgentState, projectId?: Id): AgentInfo[] {
    return [...this.agents.values()].filter((a) => a.state === state && (!projectId || a.projectId === projectId) && !this.project(a.projectId)?.archived);
  }
  /** Сам свободен, но ждёт итогов от тех, кого создал. */
  pending(a: AgentInfo): boolean { return a.state === 'idle' && this.under(a.id).some((k) => busy(k.state)); }
  /** Суть запроса без «Агент «…»:» в начале: имя агента на экране и так рядом. */
  request(agentId: Id): string | undefined { return this.approvalOf(agentId)?.summary.replace(/^Агент «.*?»: /, '').replace(/^./u, (c) => c.toUpperCase()); }
  approvalOf(agentId: Id): Approval | undefined { return [...this.approvals.values()].find((a) => a.agentId === agentId); }

  usage(projectId: Id): Usage {
    return this.inProject(projectId).reduce((sum, a) => ({ input: sum.input + a.usage.input, output: sum.output + a.usage.output }), { input: 0, output: 0 });
  }

  /** Закончил, а человек ещё не смотрел. */
  fresh(a: AgentInfo): boolean { return (a.state === 'done' || a.state === 'failed') && a.role !== 'subagent' && a.updatedAt > (this.seen[a.id] ?? this.seen['*'] ?? 0); }
  see(id: Id): void {
    const a = this.agents.get(id);
    if (!a || (this.seen[id] ?? this.seen['*'] ?? 0) >= a.updatedAt) return;
    this.seen[id] = a.updatedAt;
    this.onSeen(this.seen);
    this.emit({ type: 'list' });
  }

  /** Что агент делает прямо сейчас: последний незаконченный шаг, иначе последний. */
  step(id: Id): ToolStep | undefined {
    const steps = this.live.get(id)?.steps.filter(Boolean) ?? [];
    return steps.findLast((s) => s.state === 'run') ?? steps.at(-1);
  }
}
