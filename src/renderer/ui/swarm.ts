import { type Swarm, SWARM_LAYOUTS, SWARM_SIZE, type SwarmLayout, type SwarmSettings } from '../../shared/agents';
import type { World } from '../world';
import { act, brain, h, icon, plural, stateMark, STATES, tokens, when } from './dom';
import { stepText } from './steps';

const LAYOUTS: Record<SwarmLayout, string> = { hierarchy: 'через ведущего', mesh: 'друг с другом' };
const ENDED = { running: 'Рой работает', done: 'Рой закончил', stopped: 'Рой остановлен', failed: 'Рой сломался' };
export const plainSwarm: SwarmSettings = { on: false, size: SWARM_SIZE.default, layout: 'hierarchy' };

/** «Обычный / Рой». Одинаково выглядит у поля ввода и в проекте. */
export function modeSwitch(on: boolean, change: (on: boolean) => void): HTMLElement {
  const button = (value: boolean, text: string, title: string) => h('button', { type: 'button', title, 'aria-pressed': String(on === value), on: { click: () => { if (on !== value) change(value); } } }, text);
  return h('div', { class: 'segments', role: 'group', 'aria-label': 'Режим работы' }, button(false, 'Обычный', 'Отвечает один агент'), button(true, 'Рой', 'Задачу делят между собой несколько агентов'));
}
/** Размер, раскладка и предел. id различает поле ввода и экран проекта. */
export function swarmFields(id: string, value: SwarmSettings, change: (next: SwarmSettings) => void): HTMLElement[] {
  const size = h('input', { id: `${id}-size`, type: 'number', min: String(SWARM_SIZE.min), max: String(SWARM_SIZE.max), value: String(value.size) });
  const layout = h('select', { id: `${id}-layout` }, ...SWARM_LAYOUTS.map((l) => h('option', { value: l, selected: l === value.layout }, LAYOUTS[l])));
  const limit = h('input', { id: `${id}-limit`, type: 'number', min: '1000', step: '50000', value: value.tokenLimit ? String(value.tokenLimit) : '', placeholder: 'обычный' });
  const send = () => {
    const { tokenLimit: _old, ...rest } = value;
    value = { ...rest, size: Math.min(SWARM_SIZE.max, Math.max(SWARM_SIZE.min, Math.round(Number(size.value)) || SWARM_SIZE.default)), layout: layout.value as SwarmLayout, ...(Number(limit.value) > 0 && { tokenLimit: Math.max(1000, Math.round(Number(limit.value))) }) };
    size.value = String(value.size);
    change(value);
  };
  for (const c of [size, layout, limit]) c.addEventListener('change', send);
  const part = (text: string, control: HTMLElement) => h('label', {}, h('span', {}, text), control);
  return [part('Агентов', size), part('Общаются', layout), part('Предел токенов', limit)];
}

export const spent = (s: Swarm): number => s.usage.input + s.usage.output;
const active = (world: World, s: Swarm) => s.members.filter((m) => { const state = world.agents.get(m.agentId)?.state; return state === 'working' || state === 'needs_you'; }).length;
export const swarmLine = (world: World, s: Swarm): string =>
  s.state === 'running' ? `${active(world, s)} из ${plural(s.members.length, 'агента', 'агентов', 'агентов')} в деле, потрачено ${tokens(spent(s))} из ${tokens(s.tokenLimit)}` : `Потрачено ${tokens(spent(s))} из ${tokens(s.tokenLimit)}`;

/** Рой целиком: кто что делает, чьи файлы, общая доска, одна кнопка на всех. */
export function swarmBlock(world: World, s: Swarm, open: (id: string) => void, wide: boolean): HTMLElement {
  const part = spent(s) / s.tokenLimit, meter = h('i', { class: part > 0.85 ? 'hot' : '' });
  meter.style.width = `${Math.min(100, part * 100)}%`;
  const lead = world.agents.get(s.leadId);
  const member = (m: Swarm['members'][number]) => {
    const a = world.agents.get(m.agentId), step = a && world.step(a.id);
    const now = !a ? 'Удалён' : a.state === 'needs_you' ? world.request(a.id) ?? 'Ждёт вас' : a.state === 'working' ? (step ? stepText(step) : 'Думает') : STATES[a.state];
    return h('li', { 'data-member': m.agentId }, a ? stateMark(a) : icon('cross'),
      h('div', {}, h('button', { type: 'button', class: 'open', disabled: !a, on: { click: () => open(m.agentId) } }, h('b', {}, m.role)), h('p', {}, m.task), h('p', { class: `now ${a?.state ?? ''}` }, now),
        m.files.length > 0 && h('p', { class: 'files' }, h('span', { class: 'sr' }, 'Его файлы: '), ...m.files.slice(0, 6).map((f) => h('code', {}, f)), m.files.length > 6 && `и ещё ${m.files.length - 6}`)));
  };
  const board = [...s.board].reverse();
  return h('section', { class: `swarm ${s.state}`, 'data-swarm': s.id, 'aria-label': 'Рой агентов' },
    h('header', {}, h('div', {}, h('h2', {}, ENDED[s.state], lead && h('span', { class: 'soft' }, ` ведёт «${lead.role === 'coordinator' ? world.project(s.projectId)?.name ?? lead.title : lead.title}»`)), h('p', { class: 'soft' }, `${swarmLine(world, s)}. Общаются ${LAYOUTS[s.layout]}.`)),
      s.state === 'running' && act('stop', 'Остановить рой', () => void brain.stopSwarm(s.id), 'danger')),
    h('div', { class: 'meter', role: 'meter', 'aria-label': 'Израсходовано от предела роя', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.min(100, Math.round(part * 100))) }, meter),
    h('div', { class: 'hive' },
      h('ul', { class: 'members' }, ...s.members.map(member)),
      h('div', { class: 'board' }, h('h3', {}, 'Общая доска'), board.length
        ? h('ul', {}, ...board.slice(0, wide ? 30 : 8).map((b) => h('li', {}, h('p', {}, h('b', {}, b.key), h('small', {}, ` ${s.members.find((m) => m.agentId === b.agentId)?.role ?? 'ведущий'}, ${when(b.at)}`)), h('p', {}, b.text))))
        : h('p', { class: 'soft' }, 'Пока пусто. Сюда агенты пишут то, что нужно знать остальным.'))));
}
