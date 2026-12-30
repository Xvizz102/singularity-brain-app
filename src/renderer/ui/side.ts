import type { AgentInfo, Id, Project } from '../../shared/agents';
import type { World } from '../world';
import type { View } from './views';
import { $, act, h, icon, iconButton, type IconName, plural, shortcut, stateMark, STATES, when } from './dom';

const RECENT = 6;
interface Hooks { open(id: Id): void; create(): void; thread(projectId: Id): void; go(view: View): void; palette(): void; settings(): void }
export interface Badges { proposals: number; skills: number }

/** «Порт игры на Godot» → «ПИ»: в полосе значков проект узнают по буквам. */
const initials = (name: string): string => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => [...w][0].toUpperCase()).join('');

/** Левая панель: кто ждёт, проекты с тредами и разделы приложения. В узком виде остаются значки. */
export class Side {
  private closed = new Set<Id>(JSON.parse(localStorage.getItem('side-closed') ?? '[]') as Id[]);
  /** У каких агентов раскрыты субагенты: по умолчанию видны только работающие. */
  private opened = new Set<Id>();
  private all = new Set<Id>();
  private frame = 0;
  current: Id | undefined;
  view: View = { name: 'galaxy' };
  badges: Badges = { proposals: 0, skills: 0 };

  constructor(private world: World, private on: Hooks) {
    $('jump').append(icon('search'), h('span', {}, 'Найти'), h('kbd', {}, shortcut('K')));
    $('jump').title = `Найти или перейти (${shortcut('K')})`;
    $('jump').addEventListener('click', on.palette);
    $('tree').addEventListener('keydown', (e) => this.keys(e));
    world.on((change) => { if (change.type === 'list') this.draw(); });
  }

  /** События идут пачками, списку хватает одной перерисовки за кадр. */
  draw(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.render());
  }

  private render(): void {
    const focused = document.activeElement?.closest<HTMLElement>('#side [data-key]')?.dataset.key;
    this.waiting();
    this.tree();
    this.places();
    if (focused) $('side').querySelector<HTMLElement>(`[data-key="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  }

  private waiting(): void {
    const list = this.world.waiting();
    $('waiting').hidden = !list.length;
    $('waiting').replaceChildren(
      h('h2', {}, icon('alert'), h('span', {}, 'Ждут вас'), h('b', {}, String(list.length))),
      ...list.slice(0, 4).map((a) => h('button', { type: 'button', class: 'wait', 'data-key': `wait-${a.id}`, title: this.name(a), on: { click: () => this.on.open(a.id) } },
        stateMark(a), h('span', {}, h('b', {}, this.name(a)), h('small', {}, this.world.approvalOf(a.id)?.summary ?? 'Задал вопрос и ждёт ответа')))),
      ...(list.length > 4 ? [h('button', { type: 'button', class: 'link', on: { click: () => this.on.go({ name: 'agents', all: true }) } }, `Показать всех: ${list.length}`)] : []));
  }

  private name(a: AgentInfo): string { return a.role === 'coordinator' ? this.world.project(a.projectId)?.name ?? a.title : a.title; }

  private tree(): void {
    const projects = this.world.projects.filter((p) => !p.archived);
    const list = h('ul', { role: 'tree', 'aria-label': 'Проекты и треды' }, ...projects.flatMap((p) => this.project(p)));
    const old = $('tree').scrollTop;
    $('tree').replaceChildren(
      h('div', { class: 'cap' }, h('h2', {}, 'Проекты'), iconButton('plus', 'Новый проект', this.on.create)),
      projects.length ? list : h('div', { class: 'none' }, h('p', {}, 'Проект держит вместе папку, чаты, агентов и память.'), act('plus', 'Создать проект', this.on.create)));
    $('tree').scrollTop = old;
    const rows = this.rows();
    (rows.find((r) => r.getAttribute('aria-selected') === 'true') ?? rows[0])?.setAttribute('tabindex', '0');
  }

  private project(p: Project): HTMLElement[] {
    const lead = this.world.coordinator(p.id), threads = this.world.threads(p.id), open = !this.closed.has(p.id);
    const waits = this.world.waiting(p.id).length, works = this.world.working(p.id).length;
    const here = Boolean(this.current && this.world.agents.get(this.current)?.projectId === p.id);
    // Раскрытый проект показывает состояния у тредов, свёрнутый собирает их в счётчики.
    const row = this.row(`p-${p.id}`, 1, `project${here ? ' here' : ''}`, lead?.id === this.current && Boolean(lead), () => lead && this.on.open(lead.id),
      lead ? stateMark(lead, threads.some((t) => this.world.fresh(t)) && !open) : icon('folder'),
      h('span', { class: 'mono', 'aria-hidden': 'true' }, initials(p.name)), h('span', { class: 'name' }, p.name),
      !open && waits > 0 && h('span', { class: 'count warn', title: 'Ждут вас' }, String(waits)),
      !open && works > 0 && h('span', { class: 'count', title: 'Работают' }, String(works)));
    row.title = `${p.name}${lead ? `: ${STATES[lead.state].toLowerCase()}` : ''}${waits ? `, ждут вас: ${waits}` : ''}${works ? `, работают: ${works}` : ''}`;
    row.setAttribute('aria-expanded', String(open));
    row.dataset.project = p.id;
    row.prepend(this.chevron(open, () => this.toggle(p.id)));
    row.append(iconButton('plus', `Новый тред в «${p.name}»`, (e) => { e.stopPropagation(); this.on.thread(p.id); }));
    if (!open) return [row];
    const shown = this.all.has(p.id) ? threads : threads.filter((t, i) => i < RECENT || t.state === 'needs_you' || t.state === 'working' || t.id === this.current || this.world.fresh(t));
    const more = threads.length - shown.length;
    return [row, ...shown.flatMap((t) => this.agent(t, 2)),
      ...(more > 0 || (this.all.has(p.id) && threads.length > RECENT)
        ? [this.row(`more-${p.id}`, 2, 'more', false, () => { if (!this.all.delete(p.id)) this.all.add(p.id); this.draw(); }, h('span', { class: 'name' }, more > 0 ? `Ещё ${plural(more, 'тред', 'треда', 'тредов')}` : 'Показать только свежие'))]
        : [])];
  }

  private agent(a: AgentInfo, level: number): HTMLElement[] {
    const kids = this.world.children(a.id), open = this.opened.has(a.id), fresh = this.world.fresh(a);
    const busy = a.state === 'working' || a.state === 'needs_you';
    const visible = open ? kids : kids.filter((k) => k.state === 'working' || k.state === 'needs_you' || k.id === this.current);
    const row = this.row(`a-${a.id}`, level, `${fresh ? 'fresh' : ''}${busy ? ' busy' : ''}`, a.id === this.current, () => this.on.open(a.id),
      stateMark(a, fresh), h('span', { class: 'name' }, a.title),
      busy || fresh ? null : h('small', {}, when(a.updatedAt)));
    row.title = `${a.title}: ${STATES[a.state].toLowerCase()}`;
    if (kids.length) {
      row.setAttribute('aria-expanded', String(open || visible.length > 0));
      row.prepend(this.chevron(open || visible.length === kids.length, () => { if (!this.opened.delete(a.id)) this.opened.add(a.id); this.draw(); }));
    }
    return [row, ...visible.flatMap((k) => this.agent(k, level + 1))];
  }

  private row(key: string, level: number, cls: string, selected: boolean, run: () => void, ...content: (Node | false | null)[]): HTMLElement {
    const row = h('li', {
      role: 'treeitem', class: cls, tabIndex: -1, 'data-key': key, 'aria-level': String(level), 'aria-selected': String(selected),
      on: { click: run },
    }, ...content);
    row.style.setProperty('--level', String(level - 1));
    return row;
  }
  private chevron(open: boolean, run: () => void): HTMLElement {
    return h('span', { class: `twist${open ? ' open' : ''}`, 'aria-hidden': 'true', on: { click: (e: Event) => { e.stopPropagation(); run(); } } }, icon('right'));
  }
  private toggle(id: Id): void {
    if (!this.closed.delete(id)) this.closed.add(id);
    localStorage.setItem('side-closed', JSON.stringify([...this.closed]));
    this.draw();
  }

  private rows(): HTMLElement[] { return [...$('tree').querySelectorAll<HTMLElement>('[role=treeitem]')]; }
  /** Стрелки ходят по дереву, вправо и влево раскрывают и сворачивают. */
  private keys(e: KeyboardEvent): void {
    const row = (e.target as HTMLElement).closest<HTMLElement>('[role=treeitem]');
    if (!row || e.target !== row) return;
    const rows = this.rows(), i = rows.indexOf(row);
    const move = { ArrowDown: rows[i + 1], ArrowUp: rows[i - 1], Home: rows[0], End: rows.at(-1) }[e.key];
    if (move) {
      e.preventDefault();
      row.tabIndex = -1;
      move.tabIndex = 0;
      move.focus();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      row.click();
    } else if ((e.key === 'ArrowRight' && row.getAttribute('aria-expanded') === 'false') || (e.key === 'ArrowLeft' && row.getAttribute('aria-expanded') === 'true')) {
      e.preventDefault();
      row.querySelector<HTMLElement>('.twist')?.click();
    }
  }

  private places(): void {
    const place = (name: View['name'], glyph: IconName, text: string, badge = 0, hint = '') => h('button', {
      type: 'button', 'data-key': `go-${name}`, title: text, 'aria-pressed': String(this.view.name === name), on: { click: () => this.on.go({ name } as View) },
    }, icon(glyph), h('span', {}, text), badge > 0 && h('b', { title: hint }, String(badge)));
    const settings = h('button', { type: 'button', id: 'open-settings', 'data-key': 'settings', title: `Настройки (${shortcut(',')})`, on: { click: this.on.settings } }, icon('settings'), h('span', {}, 'Настройки'));
    $('places').replaceChildren(
      place('notes', 'book', 'Заметки', this.badges.proposals, 'Предложения агентов'),
      place('skills', 'spark', 'Скиллы', this.badges.skills, 'Ждут решения'),
      place('plugins', 'plug', 'Плагины'), settings);
  }
}
