import type { SkillDetail, SkillInfo } from '../../shared/packs';
import { renderMarkdown } from '../markdown';
import { diffView } from './diff';
import { act, brain, errorNode, h, icon, iconButton, plural } from './dom';
import { field } from './settings';
import { blank, type Context, type Factory, head, type Screen } from './views';

const ORIGIN = { own: 'Написан здесь', import: 'Из набора', builtin: 'Встроенный' };
const whole = (v: { description: string; body: string }) => `${v.description}\n\n${v.body.trim()}\n`;
const record = ({ used, helped }: SkillInfo['stats']) => (used ? `Помог ${helped} из ${plural(used, 'раза', 'раз', 'раз')}` : 'Ещё не применялся');

export const skillsScreen: Factory = (el, context, view: { id?: string }) => (view.id ? detail(el, context, view.id) : overview(el, context));

function overview(el: HTMLElement, context: Context): Screen {
  let run = 0;
  async function draw(): Promise<void> {
    const mine = ++run, { skills, settings } = await brain.skills();
    if (mine !== run) return;
    const row = (s: SkillInfo) => h('li', {},
      h('button', { type: 'button', class: 'entry', on: { click: () => context.go({ name: 'skills', id: s.id }) } }, icon('spark'), h('span', {}, h('b', {}, s.name), h('small', {}, s.description), h('small', {}, `${ORIGIN[s.origin]}. ${record(s.stats)}`))),
      s.pending ? h('span', { class: 'tag warn' }, `новая версия ${s.pending.version}`) : s.state === 'draft' ? h('span', { class: 'tag warn' }, 'черновик') : s.state === 'off' ? h('span', { class: 'tag' }, 'выключен') : null);
    const section = (title: string, list: SkillInfo[]) => (list.length ? [h('section', {}, h('h2', {}, title), h('ul', { class: 'lines' }, ...list.map(row)))] : []);
    const waits = (s: SkillInfo) => Boolean(s.pending) || s.state === 'draft';
    const auto = h('input', { type: 'checkbox', checked: settings.auto, on: { change: async () => {
      // Главный процесс переспрашивает и может отказать, поэтому берём то, что он вернул.
      auto.checked = (await brain.setSkillSettings({ ...settings, auto: auto.checked })).auto;
    } } });
    el.replaceChildren(
      head('Свои скиллы', 'Приёмы, которые агенты записали себе, чтобы в следующий раз сделать быстрее', act('plug', 'Найти готовые', () => context.go({ name: 'plugins' }))),
      skills.length
        ? h('div', { class: 'scroll sheet wide' }, ...section('Ждут вашего решения', skills.filter(waits)), ...section('Работают', skills.filter((s) => !waits(s) && s.state === 'active')), ...section('Выключены', skills.filter((s) => !waits(s) && s.state === 'off')),
          h('section', {}, h('label', { class: 'check' }, auto, 'Включать проверенные новые версии без вопроса'), h('p', { class: 'soft' }, 'Скиллы, в которые попал чужой текст, спросят всё равно.')))
        : blank('spark', 'Скиллов пока нет', 'Когда агент найдёт удачный приём, он предложит сохранить его здесь. Готовые скиллы можно взять из репозитория на GitHub.', act('plug', 'Найти готовые', () => context.go({ name: 'plugins' }))));
  }
  return { draw, pack: (e) => { if (e.type === 'changed' && e.what === 'skills') void draw(); } };
}

function detail(el: HTMLElement, context: Context, id: string): Screen {
  let editing = false, touched = false, shown = 0, run = 0;
  const status = h('div', { class: 'state', role: 'status' });
  const back = () => act('back', 'К скиллам', () => context.go({ name: 'skills' }));
  async function job(work: () => Promise<unknown>, done: string): Promise<void> {
    try {
      await work();
      touched = editing = false;
      shown = 0;
      await draw();
      status.className = 'state good';
      status.textContent = done;
    } catch (e) { status.className = 'state bad'; status.replaceChildren(errorNode(e)); }
  }
  async function draw(): Promise<void> {
    const mine = ++run;
    let d: SkillDetail;
    try { d = await brain.skill(id); } catch { return el.replaceChildren(head('Скилла нет', 'Его удалили.', back())); }
    if (mine === run) render(d);
  }

  function render({ skill: s, bodies }: SkillDetail): void {
    const now = bodies.find((b) => b.version === s.version) ?? bodies.at(-1)!;
    const next = s.pending && bodies.find((b) => b.version === s.pending!.version);
    const past = bodies.filter((b) => b.version !== s.version && b.version !== s.pending?.version).reverse();
    const redraw = () => render({ skill: s, bodies });

    const description = h('textarea', { rows: 2, class: 'prose', maxLength: 1024, value: now.description, on: { input: () => { touched = true; } } });
    const body = h('textarea', { rows: 16, value: now.body, on: { input: () => { touched = true; } } });
    const save = () => {
      if (!description.value.trim() || !body.value.trim()) { status.className = 'state bad'; status.textContent = 'Нужны и описание, и текст.'; return; }
      void job(() => brain.saveSkill({ id, description: description.value.trim(), body: body.value }), 'Сохранено новой версией.');
    };
    const score = (list: boolean[]) => `${list.filter(Boolean).length} из ${list.length}`;
    const proposal = next && h('section', {}, h('h2', {}, `Агент предложил версию ${next.version}`),
      h('p', {}, s.pending!.reason),
      s.comparison ? h('p', { class: `state ${s.comparison.better ? 'good' : 'warn'}` }, `На сохранённых примерах: было ${score(s.comparison.before)}, стало ${score(s.comparison.after)}.`) : h('p', { class: 'soft' }, 'На примерах новую версию не проверяли.'),
      diffView(whole(now), whole(next), true),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'primary', on: { click: () => void job(() => brain.acceptSkill(id), `Версия ${next.version} работает.`) } }, 'Принять версию'),
        h('button', { type: 'button', on: { click: () => void job(() => brain.rejectSkill(id), 'Предложение отклонено.') } }, 'Отклонить')));

    const old = past.find((b) => b.version === shown);
    const pick = h('select', { 'aria-label': 'Прошлая версия', on: { change: (e: Event) => { shown = Number((e.target as HTMLSelectElement).value); redraw(); el.querySelector<HTMLElement>('.versions select')?.focus(); } } },
      h('option', { value: '0' }, 'Выберите версию'), ...past.map((b) => h('option', { value: String(b.version), selected: b.version === shown }, `Версия ${b.version}`)));
    const remove = () => { if (confirm(`Удалить скилл «${s.name}» со всеми версиями? Вернуть не получится.`)) void brain.removeSkill(id).then(() => context.go({ name: 'skills' }), (e) => { status.className = 'state bad'; status.replaceChildren(errorNode(e)); }); };

    el.replaceChildren(
      head(s.name, `${ORIGIN[s.origin]}, версия ${s.version}. ${record(s.stats)}`, back(),
        s.state === 'active' ? h('button', { type: 'button', on: { click: () => void job(() => brain.setSkillState({ id, state: 'off' }), 'Выключен. Агенты его не видят.') } }, 'Выключить')
          : h('button', { type: 'button', class: next ? '' : 'primary', on: { click: () => void job(() => brain.setSkillState({ id, state: 'active' }), 'Включён.') } }, 'Включить'),
        iconButton('trash', 'Удалить скилл', remove)),
      h('div', { class: 'scroll sheet wide' },
        status,
        s.tainted && h('div', { class: 'ask' }, h('div', {}, h('b', {}, 'В нём есть чужой текст'), h('p', {}, 'Скилл взят из репозитория или написан по странице из сети. Прочтите его, прежде чем включать.'))),
        proposal,
        editing
          ? h('section', {}, h('h2', {}, 'Правка'), field('Когда применять', description, 'По этой строке агент решает, нужен ли ему скилл.'), field('Что делать', body),
            h('div', { class: 'row' }, h('button', { type: 'button', class: 'primary', on: { click: save } }, 'Сохранить новой версией'), h('button', { type: 'button', on: { click: () => { if (touched && !confirm('Правки пропадут. Закрыть?')) return; editing = touched = false; redraw(); } } }, 'Отмена')))
          : h('section', {}, h('div', { class: 'lang-head' }, h('h2', {}, next ? 'Что работает сейчас' : 'Что делает'), act('edit', 'Править', () => { editing = true; redraw(); el.querySelector<HTMLElement>('textarea')?.focus(); })),
            h('p', { class: 'soft' }, now.description), h('div', { class: 'markdown' }, renderMarkdown(now.body))),
        past.length > 0 && h('section', { class: 'versions' }, h('h2', {}, 'Прошлые версии'), h('div', { class: 'row' }, pick, old && act('undo', `Вернуть версию ${old.version}`, () => void job(() => brain.rollbackSkill({ id, version: old.version }), `Снова работает версия ${old.version}.`))),
          old && h('p', { class: 'soft' }, 'Зелёное вернётся, красное пропадёт.'), old && diffView(whole(now), whole(old), true))));
  }
  return { draw, pack: (e) => { if (e.type === 'changed' && e.what === 'skills' && !editing) void draw(); }, leave: () => !touched || confirm('Уйти без сохранения? Правки в скилле пропадут.') };
}
