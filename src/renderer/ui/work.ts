import type { AgentInfo, FileEdit } from '../../shared/agents';
import type { ToolStep } from '../../shared/types';
import { act, brain, copyButton, errorNode, h, icon, plural, stateMark, when } from './dom';
import { diffLines } from '../diff';
import { diffView } from './diff';
import { blank, type Factory, head } from './views';

/** Правки файлов: список слева не нужен, каждая правка раскрывается на месте. */
export const editsScreen: Factory = (el, context, view: { agentId?: string }) => {
  let edits: FileEdit[] = [], limit = 40, only = view.agentId, run = 0;
  const open = new Set<string>(), failed = new Map<string, unknown>();

  async function draw(): Promise<void> {
    const project = context.project(), mine = ++run;
    if (!project) return;
    const next = await brain.edits(project.id);
    if (mine !== run) return;
    edits = next.sort((a, b) => b.createdAt - a.createdAt);
    if (edits[0] && !open.size) open.add(edits[0].id);
    render();
  }
  function render(): void {
    const authors = [...new Set(edits.map((e) => e.agentId))].flatMap((id) => context.world.agents.get(id) ?? []);
    const list = only ? edits.filter((e) => e.agentId === only) : edits;
    const files = new Set(list.filter((e) => !e.reverted).map((e) => e.path)).size;
    const by = h('select', { 'aria-label': 'Чьи правки', on: { change: () => { only = by.value || undefined; render(); } } },
      h('option', { value: '' }, 'Все агенты'), ...authors.map((a) => h('option', { value: a.id, selected: a.id === only }, context.world.name(a))));
    const old = el.querySelector('.scroll')?.scrollTop ?? 0;
    el.replaceChildren(
      head('Правки файлов', edits.length ? `${plural(list.length, 'правка', 'правки', 'правок')}, изменено файлов: ${files}` : context.project()?.folder ?? 'Папка проекта не выбрана', authors.length > 1 && by),
      edits.length ? h('ul', { class: 'edits scroll' }, ...list.slice(0, limit).map(item), list.length > limit && h('li', {}, h('button', { type: 'button', on: { click: () => { limit += 40; render(); } } }, `Показать ещё ${Math.min(40, list.length - limit)}`)))
        : context.project()?.folder ? blank('diff', 'Агенты ещё ничего не меняли', 'Здесь появится каждая правка файла: что было, что стало и кнопка отката.')
          : blank('folder', 'У проекта нет папки', 'Выберите папку, и агенты смогут читать и править в ней файлы.', act('folder', 'Открыть настройки проекта', () => context.go({ name: 'project' }))));
    const scroll = el.querySelector('.scroll');
    if (scroll) scroll.scrollTop = old;
  }
  function item(e: FileEdit): HTMLElement {
    const agent = context.world.agents.get(e.agentId), diff = diffLines(e.before ?? '', e.after), error = failed.get(e.id);
    const cut = e.path.lastIndexOf('/') + 1;
    const body = h('div', { class: 'body' });
    const fill = () => body.replaceChildren(
      diffView(e.before ?? '', e.after),
      h('div', { class: 'row' },
        e.reverted ? h('p', { class: 'soft' }, 'Правка откачена, файл вернулся к прежнему виду.')
          : act('undo', e.before === null ? 'Удалить созданный файл' : 'Откатить правку', () => void revert(e)),
        agent && h('button', { type: 'button', on: { click: () => context.open(agent.id) } }, 'Открыть чат агента')),
      error ? h('div', { class: 'state bad', role: 'alert' }, errorNode(error)) : '');
    const details = h('details', { open: open.has(e.id), on: { toggle: () => { if (details.open) { open.add(e.id); if (!body.childElementCount) fill(); } else open.delete(e.id); } } },
      h('summary', {}, h('span', { class: 'path' }, h('span', { class: 'soft' }, e.path.slice(0, cut)), h('b', {}, e.path.slice(cut))),
        e.reverted ? h('span', { class: 'tag' }, 'откачена') : e.before === null ? h('span', { class: 'tag' }, 'новый файл') : null,
        !diff.huge && h('span', { class: 'delta' }, h('span', { class: 'plus' }, `+${diff.added}`), ' ', h('span', { class: 'minus' }, `−${diff.removed}`)),
        h('small', {}, agent ? stateMark(agent) : null, h('span', {}, agent ? context.world.name(agent) : 'Агент удалён'), ` ${when(e.createdAt)}`)), body);
    if (details.open) fill();
    return h('li', { class: e.reverted ? 'off' : '' }, details);
  }
  async function revert(e: FileEdit): Promise<void> {
    failed.delete(e.id);
    try {
      const next = await brain.revertEdit({ projectId: e.projectId, editId: e.id });
      edits = edits.map((x) => (x.id === e.id ? next : x));
    } catch (error) { failed.set(e.id, error); }
    render();
  }
  return { draw, switched: () => { only = undefined; open.clear(); void draw(); }, change: (c) => { if (c.type === 'edits' && c.projectId === context.project()?.id) void draw(); } };
};

interface Command { agent: AgentInfo; step: ToolStep; live: boolean }
/** Команды всех агентов проекта с их выводом. Живые берутся из потока, остальные из переписок. */
export const commandsScreen: Factory = (el, context) => {
  let past: Command[] = [], run = 0, limit = 60, frame = 0;
  const open = new Set<string>();

  async function draw(): Promise<void> {
    const project = context.project(), mine = ++run;
    if (!project) return;
    const agents = await Promise.all(context.world.inProject(project.id).sort((a, b) => b.updatedAt - a.updatedAt).map((a) => brain.openAgent(a.id)));
    if (mine !== run) return;
    past = agents.flatMap((a) => (a ? a.messages.toReversed().flatMap((m) => (m.steps ?? []).filter((s) => s.name === 'run_command').toReversed().map((step) => ({ agent: a, step, live: false }))) : []));
    render();
  }
  function render(): void {
    const project = context.project();
    const live = [...context.world.live].flatMap(([id, turn]) => {
      const agent = context.world.agents.get(id);
      return agent && agent.projectId === project?.id ? turn.steps.filter((s) => s?.name === 'run_command').toReversed().map((step) => ({ agent, step, live: true })) : [];
    });
    const list = [...live, ...past], bad = list.filter((c) => c.step.state === 'fail' || c.step.exitCode).length;
    el.replaceChildren(
      head('Команды', list.length ? `${plural(list.length, 'команда', 'команды', 'команд')}${bad ? `, с ошибкой: ${bad}` : ''}` : 'Каждую команду вы разрешаете в системном окне'),
      list.length ? h('ul', { class: 'edits scroll' }, ...list.slice(0, limit).map((c, i) => item(c, `${c.live}-${list.length - i}`)), list.length > limit && h('li', {}, h('button', { type: 'button', on: { click: () => { limit += 60; render(); } } }, 'Показать ещё')))
        : blank('terminal', 'Команд ещё не было', 'Когда агент запустит сборку или тесты, здесь будет сама команда, её вывод и код выхода.'));
  }
  function item({ agent, step }: Command, key: string): HTMLElement {
    // Первая строка «Exit 0» нужна модели: человеку итог уже виден значком.
    const output = step.output?.replace(/^Exit -?\w+\n/, '');
    const failedRun = step.state === 'fail' || Boolean(step.exitCode);
    const details = h('details', { open: open.has(key) || step.state === 'run', on: { toggle: () => { if (details.open) open.add(key); else open.delete(key); } } },
      h('summary', {}, step.state === 'run' ? h('span', { class: 'spin' }) : h('span', { class: `ran ${failedRun ? 'bad' : 'good'}` }, icon(failedRun ? 'cross' : 'check')),
        h('code', { class: 'path' }, step.detail),
        step.exitCode !== undefined && step.exitCode !== 0 && h('span', { class: 'tag bad' }, `код ${step.exitCode}`),
        h('small', {}, stateMark(agent), h('span', {}, context.world.name(agent)))),
      h('div', { class: 'body' }, output
        ? h('div', { class: 'code' }, copyButton('Копировать вывод', () => output ?? ''), h('pre', { tabIndex: 0 }, h('code', {}, output)))
        : h('p', { class: 'soft' }, step.state === 'run' ? 'Выполняется, вывод появится в конце.' : 'Команда ничего не вывела.')));
    return h('li', {}, details);
  }
  const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(render); };
  return { draw, switched: () => { open.clear(); void draw(); }, change: (c) => {
    if (c.type === 'turn') void draw();
    if (c.type === 'live' && context.world.step(c.agentId)?.name === 'run_command') later();
  } };
};
