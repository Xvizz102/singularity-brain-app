import { skillOf, type World } from '../world';
import { $, brain, h, icon, type IconName, iconButton, kindMark, stateMark, STATES } from './dom';
import { noteRef } from './notes';

export interface Command { title: string; hint?: string; icon: IconName; run(): void }
interface Item { key: string; title: string; hint: string; mark: Node; run(): void; note?: string }
interface Hooks { open(id: string): void; note(id: string): void; skill(id: string): void; commands(): Command[]; hits(ids: string[] | null): void; peek(id: string | null): void }

/** Слова запроса должны встретиться все. Начало названия важнее начала слова, а оно важнее середины. */
export function score(query: string, text: string): number {
  const where = text.toLowerCase().replaceAll('ё', 'е');
  let total = 0;
  for (const word of query.toLowerCase().replaceAll('ё', 'е').split(/\s+/).filter(Boolean)) {
    const at = where.indexOf(word);
    if (at < 0) return 0;
    total += at === 0 ? 4 : /[\s«"'(/-]/.test(where[at - 1]) ? 3 : 1;
  }
  return total;
}
const best = <T>(query: string, list: T[], text: (x: T) => string, max: number): T[] =>
  list.map((x) => ({ x, n: score(query, text(x)) })).filter((r) => r.n > 0).sort((a, b) => b.n - a.n).slice(0, max).map((r) => r.x);

/** Ctrl+K: проекты, треды, скиллы и действия в одном поле. Найденное в базе светится в галактике. */
export class Palette {
  private dialog = $<HTMLDialogElement>('palette');
  private input = h('input', { type: 'text', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'found', 'aria-autocomplete': 'list', 'aria-label': 'Найти или перейти', placeholder: 'Проект, тред, скилл или действие', autocomplete: 'off', spellcheck: false });
  private list = h('div', { id: 'found', role: 'listbox', 'aria-label': 'Найденное' });
  private status = h('p', { class: 'sr', role: 'status' });
  private items: Item[] = [];
  private active = 0;
  private run = 0;
  private skills: { id: string; name: string; description: string }[] = [];

  constructor(private world: World, private on: Hooks) {
    this.dialog.append(h('div', { class: 'field-row' }, icon('search'), this.input, iconButton('close', 'Закрыть', () => this.dialog.close(), 'Esc')), this.list, this.status);
    this.input.addEventListener('input', () => void this.search());
    this.input.addEventListener('keydown', (e) => {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (step) { e.preventDefault(); this.mark(this.active + step, true); }
      else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.choose(this.active); }
    });
    this.dialog.addEventListener('click', (e) => { if (e.target === this.dialog) this.dialog.close(); });
    this.dialog.addEventListener('close', () => { this.run++; on.peek(null); on.hits(null); });
  }

  open(): void {
    this.input.value = '';
    this.dialog.showModal();
    void brain.skills().then(({ skills }) => { this.skills = skills; }, () => {});
    void this.search();
  }

  private async search(): Promise<void> {
    const mine = ++this.run, q = this.input.value.trim(), { world } = this;
    const threads = [...world.agents.values()].filter((a) => a.role !== 'coordinator').sort((a, b) => b.updatedAt - a.updatedAt);
    const agentItem = (id: string): Item => {
      const a = world.agents.get(id)!, p = world.project(a.projectId);
      return { key: `a-${id}`, title: a.role === 'coordinator' ? p?.name ?? a.title : a.title, hint: a.role === 'coordinator' ? STATES[a.state] : `${p?.name ?? ''}, ${STATES[a.state].toLowerCase()}`, mark: stateMark(a, world.fresh(a)), run: () => this.on.open(id) };
    };
    const command = (c: Command): Item => ({ key: `c-${c.title}`, title: c.title, hint: c.hint ?? '', mark: icon(c.icon), run: c.run });
    const projects = (list: typeof world.projects): Item[] => list.flatMap((p) => {
      const lead = world.coordinator(p.id);
      return lead ? [{ ...agentItem(lead.id), hint: p.archived ? 'В архиве' : p.folder ?? STATES[lead.state] }] : [];
    });
    const commands = this.on.commands();
    let groups: [string, Item[]][];
    if (!q) {
      const waits = world.waiting().map((a) => a.id);
      groups = [['Ждут вас', waits.map(agentItem)], ['Недавнее', threads.filter((a) => a.role === 'thread' && !waits.includes(a.id)).slice(0, 5).map((a) => agentItem(a.id))], ['Действия', commands.slice(0, 7).map(command)]];
    } else {
      const found = await brain.search(q);
      if (mine !== this.run) return;
      this.on.hits(found.map((n) => n.id));
      groups = [
        ['Проекты', projects(best(q, world.projects, (p) => p.name, 5))],
        ['Треды и субагенты', best(q, threads, (a) => a.title, 6).map((a) => agentItem(a.id))],
        ['Действия', best(q, commands, (c) => c.title, 5).map(command)],
        ['База', found.filter((n, i) => found.findIndex((x) => skillOf(x.id) === skillOf(n.id)) === i).slice(0, 8).map((n) => ({ key: `n-${n.id}`, title: noteRef(skillOf(n.id))?.title ?? n.title, hint: noteRef(n.id)?.category ?? n.category, mark: kindMark(n.kind), note: n.id, run: () => this.on.note(n.id) }))],
        ['Свои скиллы', best(q, this.skills, (s) => `${s.name} ${s.description}`, 5).map((s) => ({ key: `s-${s.id}`, title: s.name, hint: s.description, mark: icon('spark'), run: () => this.on.skill(s.id) }))],
      ];
    }
    groups = groups.filter(([, items]) => items.length);
    this.items = groups.flatMap(([, items]) => items);
    let i = 0;
    this.list.replaceChildren(...groups.map(([title, items], g) => h('div', { role: 'group', 'aria-labelledby': `g${g}` }, h('h2', { id: `g${g}` }, title), ...items.map((item) => {
      const at = i++;
      return h('div', { id: `it-${at}`, role: 'option', class: 'opt', on: { pointermove: () => { if (this.active !== at) this.mark(at); }, click: () => this.choose(at) } },
        item.mark, h('span', {}, item.title), h('small', {}, item.hint));
    }))));
    if (!this.items.length) this.list.append(h('p', { class: 'soft' }, `По запросу «${q}» ничего нет. Попробуйте другое слово.`));
    this.status.textContent = q ? `Найдено: ${this.items.length}` : '';
    this.list.scrollTop = 0;
    this.mark(0);
  }

  private mark(i: number, scroll = false): void {
    const options = [...this.list.querySelectorAll<HTMLElement>('.opt')];
    this.active = options.length ? (i + options.length) % options.length : 0;
    options.forEach((o, k) => o.setAttribute('aria-selected', String(k === this.active)));
    if (options.length) this.input.setAttribute('aria-activedescendant', `it-${this.active}`);
    else this.input.removeAttribute('aria-activedescendant');
    if (scroll) options[this.active]?.scrollIntoView({ block: 'nearest' });
    this.on.peek(this.items[this.active]?.note ?? null);
  }
  private choose(i: number): void {
    const item = this.items[i];
    if (!item) return;
    this.dialog.close();
    item.run();
  }
}
