import type { AgentInfo } from '../../shared/agents';
import { $, act, agentsCount, brain, elapsed, errorText, h, iconButton, stateMark, STATES, tokens, when } from './dom';
import { explain, shortModel } from './models';
import { stepText } from './steps';
import { swarmBlock } from './swarm';
import { blank, type Factory, head } from './views';

const ROLE = { coordinator: 'координатор', thread: 'тред', subagent: 'субагент' };

/** Дерево агентов проекта: кто чем занят прямо сейчас, сколько потратил, остановить или написать. */
export const agentsScreen: Factory = (el, context, view: { all?: boolean }) => {
  const { world } = context;
  const hives = h('div', { class: 'hives' });
  let past = false;
  const rows = new Map<string, HTMLElement>();
  let all = Boolean(view.all), filter: 'active' | 'all' = 'active', timer = 0, frame = 0;

  const doing = (a: AgentInfo): string => {
    if (a.state === 'needs_you') return world.request(a.id) ?? 'Задал вопрос и ждёт ответа';
    if (a.state === 'failed') { const f = world.failures.get(a.id); return f ? explain(f.kind, a.model.provider, errorText(f.message)).title : 'Остановился из-за ошибки'; }
    if (world.pending(a)) return 'Ждёт итогов от своих агентов';
    if (a.state !== 'working') return `${STATES[a.state]}, ${when(a.updatedAt)}`;
    const step = world.step(a.id), text = world.live.get(a.id)?.text;
    return step?.state === 'run' ? stepText(step) : text ? 'Пишет ответ' : step ? stepText(step) : 'Думает';
  };
  const row = (a: AgentInfo, level: number): HTMLElement => {
    const active = a.state === 'working' || a.state === 'needs_you' || world.pending(a), name = world.name(a);
    const node = h('li', { class: `agent ${a.state}`, 'data-agent': a.id },
      stateMark(a, world.fresh(a)),
      h('button', { type: 'button', class: 'open', on: { click: () => context.open(a.id) } },
        h('b', {}, name), h('small', {}, `${ROLE[a.role]}, ${shortModel(a.model)}`), h('span', { class: 'doing' }, doing(a))),
      h('span', { class: 'cost' }, h('span', { class: 'time' }, world.since.has(a.id) ? elapsed(Date.now() - world.since.get(a.id)!) : ''), h('small', {}, `${tokens(a.usage.input + a.usage.output)} ток.`)),
      active ? iconButton('stop', `Остановить: ${name}`, () => void brain.stopAgent(a.id))
        : a.state === 'stopped' || a.state === 'failed' ? iconButton('play', `Продолжить: ${name}`, () => void brain.resumeAgent(a.id))
          : iconButton('chat', `Написать: ${name}`, () => { context.open(a.id); $('input').focus(); }));
    node.style.setProperty('--level', String(level));
    rows.set(a.id, node);
    return node;
  };
  const busy = (a: AgentInfo): boolean => a.state === 'working' || a.state === 'needs_you' || world.children(a.id).some(busy);
  const branch = (a: AgentInfo, level: number): HTMLElement[] => [row(a, level), ...world.children(a.id).filter((k) => filter === 'all' || busy(k) || world.fresh(k)).flatMap((k) => branch(k, level + 1))];

  function draw(): void {
    const project = context.project();
    if (!project) return;
    const focused = (document.activeElement as HTMLElement)?.closest<HTMLElement>('[data-agent]')?.dataset.agent;
    rows.clear();
    const projects = all ? world.projects.filter((p) => !p.archived) : [project];
    const mine = projects.flatMap((p) => world.inProject(p.id));
    const count = (state: AgentInfo['state']) => mine.filter((a) => a.state === state).length;
    const works = count('working'), waits = count('needs_you');
    const roots = projects.flatMap((p) => {
      const lead = world.coordinator(p.id);
      // Тред без родителя создал сам человек: он стоит рядом с координатором, а не под ним.
      const loose = world.threads(p.id).filter((t) => !t.parentId);
      return [...(lead ? [lead] : []), ...loose.filter((t) => filter === 'all' || busy(t) || world.fresh(t))];
    });
    const segment = (id: typeof filter, text: string) => h('button', { type: 'button', 'aria-pressed': String(filter === id), on: { click: () => { filter = id; draw(); } } }, text);
    drawSwarms();
    el.replaceChildren(
      head(all ? 'Агенты во всех проектах' : 'Агенты', works + waits ? [works && `Работают: ${works}`, waits && `${works ? 'ждут' : 'Ждут'} вас: ${waits}`].filter(Boolean).join(', ') : 'Сейчас никто не работает',
        works + waits > 0 && act('stop', 'Остановить всех', () => void brain.stopAll(all ? undefined : project.id), 'danger')),
      h('div', { class: 'filters' },
        h('div', { class: 'segments', role: 'group', 'aria-label': 'Какие агенты' }, segment('active', 'Активные'), segment('all', `Все: ${mine.length}`)),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: all, on: { change: () => { all = !all; draw(); } } }), 'Все проекты')),
      h('div', { class: 'scroll' }, hives, h('ul', { class: 'agents' }, ...roots.flatMap((a) => branch(a, 0)))),
      ...(mine.length <= projects.length
        ? [blank('tree', 'Тредов пока нет', 'Дайте координатору задачу в чате, и он сам разделит её на треды и субагентов. Можно создать тред и вручную, кнопкой + у проекта.')]
        : filter === 'active' && rows.size <= projects.length ? [h('p', { class: 'soft hint' }, `Закончили работу: ${agentsCount(mine.length - rows.size)}. Они под кнопкой «Все».`)] : []));
    if (focused) rows.get(focused)?.querySelector<HTMLElement>('.open')?.focus();
  }

  /** Работающие рои и последний закончивший: он нужен, пока человек читает итог. Остальные по кнопке. */
  function drawSwarms(): void {
    const project = context.project();
    if (!project) return;
    const list = (all ? world.projects.filter((p) => !p.archived) : [project]).flatMap((p) => world.swarmsIn(p.id));
    const running = list.filter((s) => s.state === 'running'), rest = list.filter((s) => s.state !== 'running');
    const shown = [...running, ...(past ? rest : running.length ? [] : rest.slice(0, 1))];
    const held = (document.activeElement as HTMLElement)?.closest<HTMLElement>('[data-member]')?.dataset.member, top = hives.querySelector('.board')?.scrollTop ?? 0;
    hives.replaceChildren(...shown.map((s) => swarmBlock(world, s, (id) => context.open(id), shown.length === 1)),
      ...(rest.length > shown.length - running.length || past ? [h('button', { type: 'button', class: 'link', on: { click: () => { past = !past; drawSwarms(); } } }, past ? 'Скрыть прошлые рои' : `Прошлые рои: ${rest.length}`)] : []));
    if (held) hives.querySelector<HTMLElement>(`[data-member="${held}"] .open`)?.focus();
    const board = hives.querySelector('.board');
    if (board) board.scrollTop = top;
  }

  const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); };
  timer = window.setInterval(() => {
    if (!el.contains(rows.values().next().value ?? null)) return clearInterval(timer);
    for (const [id, at] of world.since) rows.get(id)?.querySelector('.time')?.replaceChildren(elapsed(Date.now() - at));
  }, 1000);
  return {
    draw, switched: draw,
    change(change) {
      if (change.type === 'list') later();
      if (change.type === 'swarm') drawSwarms();
      // Шаги идут часто: меняем только строку, а не всё дерево.
      if (change.type === 'live') {
        const a = world.agents.get(change.agentId), out = rows.get(change.agentId)?.querySelector('.doing');
        if (a && out && out.textContent !== doing(a)) out.textContent = doing(a);
        const now = hives.querySelector(`[data-member="${change.agentId}"] .now`);
        if (a && now && a.state === 'working' && now.textContent !== doing(a)) now.textContent = doing(a);
      }
    },
  };
};
