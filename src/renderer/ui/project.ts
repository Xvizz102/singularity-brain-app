import type { AgentInfo, ModelRef, PermissionMode, Project } from '../../shared/agents';
import type { ProjectPatch } from '../../shared/ipc';
import { act, brain, errorNode, h, icon, stateMark, tokens } from './dom';
import { computerSection } from './computer';
import { modelText, setProjectModel } from './models';
import { field } from './settings';
import { modeSwitch, plainSwarm, swarmFields } from './swarm';
import { type Factory, head } from './views';

const MODES: { id: PermissionMode; title: string; text: string }[] = [
  { id: 'ask', title: 'Спрашивать обо всём', text: 'Каждая правка файла и каждая команда ждут вашего разрешения.' },
  { id: 'edits', title: 'Править файлы без вопросов', text: 'Правки сразу попадают в папку, их можно откатить. Команды всё равно ждут разрешения.' },
  { id: 'plan', title: 'Только читать и планировать', text: 'Агенты ничего не меняют и не запускают.' },
];

/** Всё о проекте на одном экране. Поля сохраняются сами, когда из них выходят. */
export const projectScreen: Factory = (el, context, view: { focus?: 'limit' }) => {
  let saved = 0, run = 0;
  const status = h('div', { class: 'state good', role: 'status' });

  async function draw(): Promise<void> {
    const mine = ++run;
    // Память могли дополнить агенты, поэтому проект перечитывается.
    const id = context.project()?.id, fresh = (await brain.projects()).find((p) => p.id === id);
    if (mine !== run || !fresh) return;
    context.world.setProject(fresh);
    const servers = (await brain.settings()).mcpServers.map((s) => s.name);
    if (mine !== run) return;
    render(fresh, servers);
    if (view.focus) { const limit = el.querySelector<HTMLInputElement>('#token-limit')!; limit.scrollIntoView({ block: 'center' }); limit.focus(); delete view.focus; }
  }
  async function save(p: Project, patch: ProjectPatch): Promise<Project> {
    try {
      return done(await brain.updateProject({ id: p.id, patch }));
    } catch (e) {
      failed(e);
      return p;
    }
  }
  function done(next: Project): Project {
    context.world.setProject(next);
    status.className = 'state good';
    status.textContent = 'Сохранено';
    clearTimeout(saved);
    saved = window.setTimeout(() => { status.textContent = ''; }, 2500);
    return next;
  }
  function failed(e: unknown, lead = 'Не сохранилось.'): void {
    status.className = 'state bad';
    status.replaceChildren(errorNode(e, lead));
  }

  function render(p: Project, servers: string[]): void {
    const swarm = p.swarm ?? plainSwarm;
    const redraw = (next: Project | null) => { if (next) { context.world.setProject(next); render(next, servers); } };
    const text = (key: 'name' | 'instructions' | 'memory', control: HTMLInputElement | HTMLTextAreaElement) => {
      control.value = p[key];
      control.addEventListener('change', () => {
        if (key === 'name' && !control.value.trim()) { control.value = p.name; return; }
        void save(p, { [key]: control.value }).then((next) => { p = next; });
      });
      return control;
    };
    const model = (key: 'coordinator' | 'worker') => {
      const button = h('button', { type: 'button', class: 'pick', 'aria-haspopup': 'dialog' });
      const show = (ref: ModelRef) => button.replaceChildren(h('span', {}, ...modelText(ref)), icon('down'));
      // Координатор один и уже создан: показываем его модель, а не настройку для новых.
      const now = () => (key === 'coordinator' && context.world.inProject(p.id).find((a) => a.role === 'coordinator')?.model) || p.defaults[key];
      show(now());
      button.addEventListener('click', () => context.picker.open(button, now(), (ref) => {
        show(ref);
        void setProjectModel(p, { [key]: ref }).then((next) => { p = done(next.project); if (next.coordinator) context.world.addAgents([next.coordinator]); }, failed);
      }));
      return button;
    };
    const modes = MODES.map((m) => h('label', { class: 'way' }, h('input', { type: 'radio', name: 'permission', value: m.id, checked: p.permission === m.id, on: { change: () => void save(p, { permission: m.id }).then(redraw) } }), h('span', {}, h('b', {}, m.title), h('small', {}, m.text))));
    const tools = servers.map((name) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: p.mcpServers.includes(name), on: { change: (e: Event) => {
      const on = (e.target as HTMLInputElement).checked;
      void save(p, { mcpServers: on ? [...p.mcpServers, name] : p.mcpServers.filter((s) => s !== name) }).then((next) => { p = next; });
    } } }), name));

    const at = el.querySelector('.scroll')?.scrollTop ?? 0;
    el.replaceChildren(
      head(p.name, status),
      h('div', { class: 'scroll sheet' },
        h('section', {}, h('h2', {}, 'Папка'),
          h('p', { class: p.folder ? 'path' : 'soft' }, p.folder ?? 'Не выбрана. Без неё агенты отвечают и читают базу, но файлов не видят.'),
          h('div', { class: 'row' }, act('folder', p.folder ? 'Сменить папку…' : 'Выбрать папку…', () => void brain.chooseFolder({ id: p.id }).then(redraw), p.folder ? '' : 'primary'),
            p.folder && h('button', { type: 'button', on: { click: () => void brain.chooseFolder({ id: p.id, clear: true }).then(redraw) } }, 'Отвязать'))),
        h('section', {}, h('h2', {}, 'Что знают агенты'),
          field('Название', text('name', h('input', { maxLength: 80, autocomplete: 'off' }))),
          field('Инструкции', text('instructions', h('textarea', { rows: 6, class: 'prose' })), 'Ваши постоянные правила. Их видит каждый агент проекта.'),
          field('Память', text('memory', h('textarea', { rows: 6, class: 'prose' })), 'Сюда агенты сами записывают важное между задачами. Можно поправить или стереть.')),
        h('section', {}, h('h2', {}, 'Модели'),
          h('div', { class: 'pairs' }, h('span', {}, 'Координатор'), model('coordinator'), h('span', {}, 'Треды и субагенты'), model('worker')),
          h('p', { class: 'soft' }, 'Модель уже созданного треда меняется под полем ввода в его чате.')),
        h('section', {}, h('h2', {}, 'Режим роя'),
          h('p', { class: 'soft' }, 'Крупную задачу координатор делит между несколькими агентами. Каждый правит только свои файлы и тратит свои токены. Режим можно сменить у поля ввода для одного сообщения.'),
          modeSwitch(swarm.on, (on) => void save(p, { swarm: { ...swarm, on } }).then(redraw)),
          swarm.on && h('div', { class: 'swarm-set' }, ...swarmFields('project-swarm', swarm, (next) => void save(p, { swarm: next }).then((saved) => { p = saved; })))),
        h('section', {}, h('h2', {}, 'Что можно без вопросов'), h('fieldset', {}, h('legend', { class: 'sr' }, 'Режим разрешений'), ...modes)),
        computerSection(p, context.world),
        h('section', {}, h('h2', {}, 'MCP-серверы'), ...(tools.length ? tools : [h('p', { class: 'soft' }, 'Подключённых серверов нет. Их добавляют в общих настройках.')])),
        spending(p),
        h('section', {}, h('h2', {}, 'Убрать проект'), h('div', { class: 'row' },
          h('button', { type: 'button', on: { click: () => void save(p, { archived: true }).then(() => { context.go({ name: 'galaxy' }); context.gone(); }) } }, 'В архив'),
          h('button', { type: 'button', class: 'danger', on: { click: () => void remove(p) } }, 'Удалить проект')),
        h('p', { class: 'soft' }, 'Архив прячет проект из списка, вернуть его можно через быстрый переход. Файлы в папке не трогает ни то, ни другое.'))));
    el.querySelector('.scroll')!.scrollTop = at;
  }

  function spending(p: Project): HTMLElement {
    const { input, output } = context.world.usage(p.id), total = input + output;
    const top = context.world.inProject(p.id).sort((a, b) => cost(b) - cost(a)).filter((a) => cost(a) > 0).slice(0, 5);
    const limit = h('input', { id: 'token-limit', type: 'number', min: '1000', step: '100000', inputMode: 'numeric', value: p.tokenLimit ? String(p.tokenLimit) : '', placeholder: 'По умолчанию' });
    limit.addEventListener('change', () => void save(p, { tokenLimit: limit.value ? Math.max(1000, Math.round(Number(limit.value))) : undefined }).then((next) => { p = next; }));
    return h('section', {}, h('h2', {}, 'Расход токенов'),
      h('p', {}, h('b', { class: 'big' }, tokens(total)), h('span', { class: 'soft' }, ` прочитано ${tokens(input)}, написано ${tokens(output)}`)),
      p.tokenLimit ? h('div', { class: 'meter', role: 'meter', 'aria-label': 'Израсходовано от предела', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.min(100, Math.round((total / p.tokenLimit) * 100))) }, bar(total / p.tokenLimit, total / p.tokenLimit > 0.85)) : '',
      top.length > 0 && h('ul', { class: 'spend' }, ...top.map((a) => h('li', {}, h('button', { type: 'button', on: { click: () => context.open(a.id) } }, stateMark(a), h('span', {}, a.role === 'coordinator' ? 'Координатор' : context.world.name(a)), h('small', {}, tokens(cost(a)))), h('div', { class: 'meter' }, bar(cost(a) / cost(top[0])))))),
      field('Предел на проект', limit, 'Сколько токенов можно потратить всего. Когда они кончатся, агенты остановятся, пока вы не поднимете предел.'));
  }
  const cost = (a: AgentInfo) => a.usage.input + a.usage.output;
  const bar = (part: number, hot = false) => { const i = h('i', { class: hot ? 'hot' : '' }); i.style.width = `${Math.min(100, part * 100)}%`; return i; };

  async function remove(p: Project): Promise<void> {
    // Спрашивает и может отказать главный процесс, поэтому итог проверяем по списку.
    try { await brain.deleteProject(p.id); } catch (e) { status.className = 'state bad'; status.replaceChildren(errorNode(e)); return; }
    if ((await brain.projects()).some((x) => x.id === p.id)) return;
    context.world.removeProject(p.id);
    context.go({ name: 'galaxy' });
    context.gone();
  }
  return { draw, switched: () => void draw(), leave: () => { (document.activeElement as HTMLElement | null)?.blur?.(); return true; } };
};
