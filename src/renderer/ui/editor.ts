import type { NoteDoc, NoteIssue, NoteProposal, NoteVersion } from '../../shared/knowledge-ipc';
import { renderMarkdown } from '../markdown';
import { diffView } from './diff';
import { act, brain, errorNode, h, icon, iconButton, plural, skillsCount, stateMark, tokens, when, whenFull } from './dom';
import { allRefs, branchTitle, noteRef } from './notes';
import { field } from './settings';
import { blank, type Context, type Factory, head, type Screen } from './views';

const ACTIONS = { create: 'Создан', save: 'Сохранён', remove: 'Удалён', reset: 'Возвращён исходный вид', restore: 'Возвращена версия' };
/** Разделы из SKILL-TREE.md. Скилл читают модели, поэтому заготовка английская. */
const template = (branch: string) => `---
name: my-skill
description: What it does and when to use it, in the third person.
branch: ${branch}
inputs: []
sources: []
---

## Use when


## Inputs


## Stop reading


## Steps
1. 

## Decisions


## Do not


## Example


## Done when
- [ ] 
`;
/** Заголовок с полями человеку удобнее видеть таблицей в тексте правки, а в предпросмотре он не нужен. */
const bodyOf = (text: string) => text.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
const titleOf = (p: NoteProposal) => noteRef(p.noteId)?.title ?? /^name:\s*(.+)$/m.exec(p.text)?.[1] ?? p.noteId;

export const notesScreen: Factory = (el, context, view: { edit?: string; create?: boolean; proposal?: string }) =>
  view.edit || view.create ? editor(el, context, view.edit) : view.proposal ? review(el, context, view.proposal) : overview(el, context);

/** Markdown скилла и его вид рядом. На узком экране вид открывается вместо текста. */
function textField(start: string, changed: () => void) {
  const input = h('textarea', { value: start, spellcheck: false, 'aria-label': 'Текст скилла' });
  const shown = h('div', { class: 'markdown shown', tabIndex: 0, role: 'region', 'aria-label': 'Как выглядит' });
  let frame = 0;
  const draw = () => shown.replaceChildren(renderMarkdown(bodyOf(input.value)));
  input.addEventListener('input', () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); changed(); });
  // Tab остаётся переходом между полями, прокрутка вида идёт за текстом.
  input.addEventListener('scroll', () => { shown.scrollTop = (input.scrollTop / Math.max(1, input.scrollHeight - input.clientHeight)) * (shown.scrollHeight - shown.clientHeight); });
  draw();
  return { input, shown };
}
const issuesList = (issues: NoteIssue[]) => (issues.length ? h('details', { class: 'issues', open: issues.some((i) => i.level === 'error') }, h('summary', {}, icon('alert'), `Замечания проверки: ${issues.length}`), h('ul', { class: 'plain' }, ...issues.map((i) => h('li', { class: i.level }, i.text)))) : null);

/** В узком окне видна одна половина: текст или вид. */
const flip = (text: string, on: boolean) => h('button', { type: 'button', class: 'flipper', on: { click: (e: Event) => { (e.target as HTMLElement).closest('.writer')!.classList.toggle('flip', on); } } }, text);

function editor(el: HTMLElement, context: Context, id: string | undefined): Screen {
  let doc: NoteDoc | null = null, dirty = false, history = false, saveKey: ((e: KeyboardEvent) => void) | undefined;
  const status = h('div', { class: 'state', role: 'status' });
  const say = (text: string | Node, cls = '') => { status.className = `state ${cls}`; status.replaceChildren(text); };
  const guard = async (job: () => Promise<void>) => { try { await job(); } catch (e) { say(errorNode(e), 'bad'); } };
  const back = () => act('back', 'К базе', () => context.go({ name: 'notes' }));

  async function draw(): Promise<void> {
    const branches = await brain.noteCategories();
    if (id) {
      doc = await brain.noteDoc(id);
      if (!doc) return el.replaceChildren(head('Скилла нет', 'Его удалили или скрыли.', back()));
    }
    render(branches);
  }

  function render(branches: { id: string; title: string }[]): void {
    const branch = h('select', { id: 'branch' }, ...branches.map((b) => h('option', { value: b.id }, branchTitle(b.id, b.title))));
    const save = h('button', { type: 'button', class: 'primary', disabled: true, on: { click: () => void store() } }, doc ? 'Сохранить' : 'Создать скилл');
    const text = textField(doc?.text ?? template(branches[0]?.id ?? 'shared'), () => { dirty = true; save.disabled = false; });
    branch.addEventListener('change', () => { text.input.value = text.input.value.replace(/^branch:.*$/m, `branch: ${branch.value}`); });
    const pane = h('div', { class: 'pane-side' });

    async function store(): Promise<void> {
      save.disabled = true;
      await guard(async () => {
        const next = doc ? await brain.saveNote({ id: doc.id, text: text.input.value }) : await brain.createNote({ category: branch.value, text: text.input.value });
        doc = next;
        dirty = false;
        id = next.id;
        render(branches);
        say(next.issues.length ? 'Сохранено, но проверка нашла замечания.' : 'Сохранено. Агенты уже читают новый текст.', next.issues.length ? 'warn' : 'good');
      });
      save.disabled = !dirty;
    }
    async function past(): Promise<void> {
      if (!doc) return;
      const current = doc, versions = await brain.noteVersions(current.id), out = h('div', { class: 'grow' });
      const show = (old: string, restore: () => Promise<NoteDoc>, name: string) => out.replaceChildren(h('p', { class: 'soft' }, 'Зелёное вернётся, красное пропадёт.'), diffView(text.input.value, old, true), h('div', { class: 'row' }, act('undo', name, () => void guard(async () => {
        if (dirty && !confirm('Несохранённые правки пропадут. Вернуть эту версию?')) return;
        doc = await restore();
        dirty = history = false;
        render(branches);
        say('Версия возвращена.', 'good');
      }), 'primary')));
      const pick = h('select', { 'aria-label': 'Версия' }, h('option', { value: '' }, 'Выберите версию'),
        ...(current.original ? [h('option', { value: 'original' }, current.baseChanged ? 'Встроенная, обновилась после вашей правки' : 'Встроенная')] : []),
        ...versions.map((v) => h('option', { value: v.versionId }, `${whenFull(v.at)}. ${ACTIONS[v.action]}`)));
      pick.addEventListener('change', () => void guard(async () => {
        if (!pick.value) return out.replaceChildren();
        if (pick.value === 'original') return show(current.original!, () => brain.resetNote(current.id), 'Вернуть встроенный текст');
        const v: NoteVersion = await brain.noteVersion({ id: current.id, versionId: pick.value });
        show(v.text, () => brain.restoreNote({ id: current.id, versionId: v.versionId }), 'Вернуть эту версию');
      }));
      pane.replaceChildren(h('div', { class: 'lang-head' }, h('h2', {}, 'Прошлые версии'), h('button', { type: 'button', on: { click: () => { history = false; el.querySelector('.writer')!.classList.remove('flip'); side(); } } }, 'Закрыть')),
        versions.length || current.original ? pick : h('p', { class: 'soft' }, 'Прошлых версий пока нет: скилл ещё не меняли.'), out);
      if (current.original) { pick.value = 'original'; pick.dispatchEvent(new Event('change')); }
      pick.focus();
    }
    const side = () => { if (history) { el.querySelector('.writer')!.classList.add('flip'); return void past(); } pane.replaceChildren(h('div', { class: 'lang-head' }, h('h2', {}, 'Как выглядит'), flip('К тексту', false)), text.shown); };
    async function remove(): Promise<void> {
      const current = doc!;
      if (!confirm(current.origin === 'own' ? `Удалить «${current.title}»? Агенты перестанут его видеть.` : `Скрыть «${current.title}»? Агенты перестанут его видеть. Вернуть можно на экране «База».`)) return;
      await guard(async () => { await brain.removeNote(current.id); dirty = false; context.go({ name: 'notes' }); });
    }
    const origin = doc && { builtin: 'встроенный', edited: 'изменён вами', own: 'ваш' }[doc.origin];
    el.replaceChildren(
      head(doc ? doc.title : 'Новый скилл', doc ? `${noteRef(doc.id)?.category ?? doc.category}, ${origin}, ${tokens(doc.tokens)} токенов` : 'Пишите по-английски: скилл читают модели, и так выходит короче.', back(),
        doc && act('clock', 'Версии', () => { history = !history; side(); }), doc && iconButton('trash', doc.origin === 'own' ? 'Удалить скилл' : 'Скрыть скилл', () => void remove())),
      ...(doc?.baseChanged ? [h('div', { class: 'ask calm' }, h('div', {}, h('b', {}, 'Встроенный текст обновился после вашей правки'), h('p', {}, 'Сравните его со своим и решите, что оставить.')), h('button', { type: 'button', on: { click: () => { history = true; side(); } } }, 'Сравнить'))] : []),
      ...(doc ? [] : [h('div', { class: 'filters' }, field('Ветка', branch, 'По ветке агент решает, где искать.'))]),
      h('div', { class: `writer${history ? ' flip' : ''}` }, h('div', { class: 'pane-text' }, h('div', { class: 'lang-head' }, h('h2', {}, 'Текст'), h('span', { class: 'soft aside-hint' }, 'Markdown, поля вверху между ---'), flip('Как выглядит', true)), text.input), pane),
      h('footer', { class: 'foot' }, status, doc && issuesList(doc.issues), h('div', { class: 'row' }, save)));
    side();
    if (!doc) { const at = text.input.value.indexOf('my-skill'); text.input.focus(); text.input.setSelectionRange(at, at + 8); text.input.scrollTop = 0; }
    if (saveKey) el.removeEventListener('keydown', saveKey);
    saveKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); if (dirty) void store(); } };
    el.addEventListener('keydown', saveKey);
  }
  return { draw, leave: () => {
    if (dirty && !confirm('Уйти без сохранения? Правки в этом скилле пропадут.')) return false;
    if (saveKey) el.removeEventListener('keydown', saveKey);
    return true;
  } };
}

/** Предложение агента: человек принимает, правит или отклоняет. */
function review(el: HTMLElement, context: Context, id: string): Screen {
  let touched = false;
  const status = h('div', { class: 'state bad', role: 'alert' });
  const list = () => { touched = false; context.go({ name: 'notes' }); };
  async function draw(): Promise<void> {
    const p = (await brain.proposals()).find((x) => x.id === id);
    if (!p) return el.replaceChildren(head('Предложение уже разобрано', '', act('back', 'К базе', list)));
    render(p, p.type === 'edit' ? await brain.noteDoc(p.noteId) : null);
  }
  function render(p: NoteProposal, old: NoteDoc | null, editing = false): void {
    const agent = context.world.agents.get(p.agentId), text = textField(p.text, () => { touched = true; });
    const decide = async (job: () => Promise<unknown>) => { try { await job(); list(); } catch (e) { status.replaceChildren(errorNode(e)); } };
    el.replaceChildren(
      head(p.type === 'new' ? `Новый скилл: ${titleOf(p)}` : `Правка: ${old?.title ?? titleOf(p)}`,
        h('span', { class: 'by' }, agent ? stateMark(agent) : icon('plug'), `${agent ? agent.title : p.agentId === 'mcp' ? 'Внешний агент' : 'Агент удалён'}, ${when(p.createdAt)}`), act('back', 'К базе', () => context.go({ name: 'notes' }))),
      h('div', { class: 'ask calm' }, h('div', {}, h('b', {}, 'Зачем'), h('p', {}, p.reason))),
      editing ? h('div', { class: 'writer' }, h('div', { class: 'pane-text' }, h('div', { class: 'lang-head' }, h('h2', {}, 'Текст'), flip('Как выглядит', true)), text.input), h('div', { class: 'pane-side' }, h('div', { class: 'lang-head' }, h('h2', {}, 'Как выглядит'), flip('К тексту', false)), text.shown))
        : h('div', { class: 'scroll sheet wide' }, h('section', {}, old ? diffView(old.text, p.text, true) : h('div', { class: 'markdown' }, renderMarkdown(bodyOf(p.text))))),
      h('footer', { class: 'foot' }, status, h('div', { class: 'row' },
        h('button', { type: 'button', class: 'danger', on: { click: () => void decide(() => brain.rejectProposal(p.id)) } }, 'Отклонить'),
        !editing && h('button', { type: 'button', on: { click: () => { render(p, old, true); el.querySelector<HTMLElement>('textarea')?.focus(); } } }, 'Поправить'),
        h('button', { type: 'button', class: 'primary', on: { click: () => void decide(() => brain.acceptProposal({ proposalId: p.id, ...(editing && { text: text.input.value }) })) } }, editing ? 'Принять с моими правками' : p.type === 'new' ? 'Добавить в базу' : 'Принять правку'))));
  }
  return { draw, leave: () => !touched || confirm('Уйти без сохранения? Ваши поправки пропадут, само предложение останется.') };
}

/** База: что ждёт решения, что человек поменял сам, и всё дерево по веткам. */
function overview(el: HTMLElement, context: Context): Screen {
  let run = 0;
  const opened = new Set<string>();
  async function draw(): Promise<void> {
    const mine = ++run;
    const [proposals, changed, removed, branches] = await Promise.all([brain.proposals(), brain.changedNotes(), brain.removedNotes(), brain.noteCategories()]);
    if (mine !== run) return;
    context.badges({ proposals: proposals.length });
    const create = () => context.go({ name: 'notes', create: true });
    const row = (mark: Node, title: string, text: string, go: () => void, ...extra: (Node | false)[]) => h('li', {}, h('button', { type: 'button', class: 'entry', on: { click: go } }, mark, h('span', {}, h('b', {}, title), text && h('small', {}, text))), ...extra);
    const section = (title: string, rows: HTMLElement[]) => (rows.length ? [h('section', {}, h('h2', {}, title), h('ul', { class: 'lines' }, ...rows))] : []);
    const skills = allRefs().filter((r) => r.kind === 'skill');
    const branch = (b: (typeof branches)[number]) => {
      const own = skills.filter((r) => r.branch === b.id), dot = h('i', { class: 'dot' });
      dot.style.setProperty('--c', own[0]?.color ?? 'var(--edge)');
      return h('details', { open: opened.has(b.id), on: { toggle: (e: Event) => { (e.target as HTMLDetailsElement).open ? opened.add(b.id) : opened.delete(b.id); } } },
        h('summary', {}, dot, h('b', {}, branchTitle(b.id, b.title)), h('small', {}, `${skillsCount(b.count)}, ${tokens(b.tokens)} токенов`)),
        h('ul', { class: 'lines' }, ...own.map((r) => { const readers = context.world.readers.get(r.id)?.size ?? 0; return row(icon('book'), r.title, '', () => { context.go({ name: 'galaxy' }); context.note(r.id); }, readers > 0 && h('span', { class: 'tag' }, `читали: ${readers}`), iconButton('edit', `Править: ${r.title}`, () => context.go({ name: 'notes', edit: r.id }))); })));
    };
    el.replaceChildren(
      head('База', 'Скиллы, по которым работают агенты. Модель сама выбирает ветку и открывает только нужные разделы.', act('plus', 'Новый скилл', create, 'primary')),
      branches.length + proposals.length + removed.length
        ? h('div', { class: 'scroll sheet wide' },
          ...section('Предложения агентов', proposals.map((p) => {
            const agent = context.world.agents.get(p.agentId);
            return row(agent ? stateMark(agent) : icon('plug'), titleOf(p), p.reason, () => context.go({ name: 'notes', proposal: p.id }), h('span', { class: 'tag warn' }, p.type === 'new' ? 'новый' : 'правка'));
          })),
          h('section', { class: 'branches' }, h('h2', {}, `Ветки. Всего ${plural(skills.length, 'скилл', 'скилла', 'скиллов')}`), ...branches.map(branch)),
          ...section('Ваши и изменённые', changed.map((n) => row(icon('edit'), n.title, `${n.origin === 'own' ? 'Ваш скилл' : 'Встроенный, изменён вами'}, ${when(n.at)}`, () => context.go({ name: 'notes', edit: n.id }), n.baseChanged && h('span', { class: 'tag warn' }, 'встроенный обновился')))),
          ...section('Скрытые', removed.map((n) => h('li', {}, h('div', { class: 'entry' }, icon('eye'), h('span', {}, h('b', {}, n.title), h('small', {}, 'Агенты его не видят'))), h('button', { type: 'button', on: { click: () => void brain.resetNote(n.id).then(draw) } }, 'Вернуть')))))
        : blank('book', 'База пуста', 'Создайте первый скилл или выберите папку с готовыми в настройках.', act('plus', 'Новый скилл', create)));
  }
  onBase = () => { if (el.isConnected && !el.hidden) void draw(); };
  return { draw, leave: () => { onBase = () => {}; return true; } };
}
let onBase = () => {};
/** База или предложения изменились: список обновляется, открытая правка остаётся как есть. */
export const baseChanged = (): void => onBase();
