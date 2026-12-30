import type { LangText, NoteDoc, NoteProposal, NoteVersion } from '../../shared/knowledge-ipc';
import { NOTE_KINDS, type NoteKind } from '../../shared/types';
import { renderMarkdown } from '../markdown';
import { act, brain, errorText, h, icon, iconButton, KINDS, kindMark, plural, stateMark, when, whenFull } from './dom';
import { diffView } from './diff';
import { noteRef } from './notes';
import { field } from './settings';
import { blank, type Context, type Factory, head, type Screen } from './views';

const same = (a: LangText, b: LangText) => a.title.trim() === b.title.trim() && a.body.trim() === b.body.trim();
const flat = (t: LangText) => `${t.title}\n\n${t.body.trim()}\n`;
const EMPTY: LangText = { title: '', body: '' };
const TEMPLATE = '## Правило\n\n\n## Почему\n\n\n## Хорошо\n\n\n## Плохо\n\n\n## Как проверить\n';
const ACTIONS = { create: 'Создана', save: 'Сохранена', remove: 'Удалена', reset: 'Возвращён исходный вид', restore: 'Возвращена версия' };

export const notesScreen: Factory = (el, context, view: { edit?: string; create?: boolean; proposal?: string }) =>
  view.edit || view.create ? editor(el, context, view.edit) : view.proposal ? review(el, context, view.proposal) : overview(el, context);

/** Поле на одном языке: заголовок, текст и предпросмотр. */
function langField(name: string, start: LangText, changed: () => void) {
  const title = h('input', { type: 'text', value: start.title, maxLength: 200, autocomplete: 'off', placeholder: 'Название', 'aria-label': `${name}: название`, class: 'note-name' });
  const body = h('textarea', { value: start.body, placeholder: 'Текст в Markdown', 'aria-label': `${name}: текст`, spellcheck: true });
  const shown = h('div', { class: 'markdown shown', hidden: true, tabIndex: 0 });
  const view = h('button', { type: 'button', class: 'link', on: { click: () => preview(shown.hidden) } }, 'Как выглядит');
  const preview = (on: boolean) => {
    shown.hidden = !on;
    body.hidden = on;
    view.textContent = on ? 'Править текст' : 'Как выглядит';
    if (on) shown.replaceChildren(renderMarkdown(body.value));
    else body.focus();
  };
  for (const c of [title, body]) c.addEventListener('input', changed);
  return {
    title, body, view, nodes: [title, body, shown] as Node[],
    get value(): LangText { return { title: title.value.trim(), body: body.value.trim() }; },
    set value(next: LangText) { title.value = next.title; body.value = next.body; if (!shown.hidden) shown.replaceChildren(renderMarkdown(next.body)); },
  };
}

/** Связи с другими заметками: чипы и поиск по базе. */
function linksField(ids: string[], changed: () => void): { node: HTMLElement; readonly value: string[] } {
  let links = [...ids], run = 0;
  const chips = h('div', { class: 'links' }), found = h('div', { class: 'suggest', role: 'group', 'aria-label': 'Найденные заметки' });
  const input = h('input', { type: 'text', autocomplete: 'off', spellcheck: false });
  const draw = () => chips.replaceChildren(...links.map((id) => {
    const ref = noteRef(id), title = ref?.title ?? id;
    const chip = h('span', { class: 'chip-link' }, h('i'), title, iconButton('close', `Убрать связь: ${title}`, () => { links = links.filter((x) => x !== id); draw(); changed(); }));
    chip.style.setProperty('--c', ref?.color ?? 'var(--edge)');
    return chip;
  }));
  input.addEventListener('input', async () => {
    const mine = ++run, q = input.value.trim(), hits = q ? await brain.search(q) : [];
    if (mine !== run) return;
    found.replaceChildren(...hits.filter((x) => !links.includes(x.id)).slice(0, 5).map((x) => h('button', { type: 'button', on: { click: () => { links.push(x.id); input.value = ''; found.replaceChildren(); draw(); changed(); input.focus(); } } }, kindMark(x.kind), x.title)));
  });
  draw();
  return { node: h('div', { class: 'linker' }, field('Связи', input, 'Начните писать название, чтобы связать заметки.'), found, chips), get value() { return links; } };
}

function editor(el: HTMLElement, context: Context, id: string | undefined): Screen {
  let doc: NoteDoc | null = null, dirty = false, busy = '';
  /** Что показано справа: английский текст, предложенный перевод или прошлая версия. */
  let side: { kind: 'en' } | { kind: 'translation'; text: LangText } | { kind: 'history' } = { kind: 'en' };
  const status = h('p', { class: 'state', role: 'status' });
  const say = (text: string, cls = '') => { status.className = `state ${cls}`; status.textContent = text; };
  const guard = async (job: () => Promise<void>) => { try { await job(); } catch (e) { say(errorText(e), 'bad'); } };

  async function draw(): Promise<void> {
    const categories = await brain.noteCategories();
    if (id) {
      doc = await brain.noteDoc(id);
      if (!doc) return el.replaceChildren(head('Заметки нет', 'Её удалили или скрыли.', back()));
    }
    render(categories);
  }
  const back = () => act('back', 'К заметкам', () => context.go({ name: 'notes' }));

  function render(categories: { id: string; title: string }[]): void {
    const start = doc ?? { ru: { title: '', body: TEMPLATE }, en: EMPTY, kind: 'do' as NoteKind, category: categories[0]?.id ?? '', tags: [], links: [], sources: [] };
    const touch = () => { dirty = true; footer(); };
    const ru = langField('Русский', start.ru, touch), en = langField('Английский', start.en, touch);
    const kind = h('select', { on: { change: touch } }, ...NOTE_KINDS.map((k) => h('option', { value: k, selected: k === start.kind }, KINDS[k].title)));
    const category = h('select', { on: { change: touch }, disabled: Boolean(doc) }, ...categories.map((c) => h('option', { value: c.id, selected: c.id === start.category }, c.title)));
    const tags = h('input', { type: 'text', value: start.tags.join(', '), autocomplete: 'off', on: { input: touch } });
    const sources = h('textarea', { rows: 2, value: start.sources.join('\n'), spellcheck: false, on: { input: touch } });
    const links = linksField(start.links, touch);
    const right = h('div', { class: 'lang' }), foot = h('footer', { class: 'foot' });

    /** Отстанет ли английский, если сохранить прямо сейчас. */
    const enStale = () => (doc ? (!same(ru.value, doc.ru) || doc.stale) && same(en.value, doc.en) : !en.value.title || !en.value.body);
    const list = (text: string, by: RegExp) => text.split(by).map((x) => x.trim()).filter(Boolean);

    async function translate(): Promise<void> {
      const text = ru.value, model = context.project()?.defaults.worker ?? context.picker.preferred;
      if (!text.title || !text.body) { say('Сначала напишите название и текст на русском.', 'bad'); return; }
      const requestId = crypto.randomUUID();
      busy = requestId;
      footer();
      try {
        const next = await brain.translateNote({ requestId, ru: text, provider: model.provider, model: model.model || 'default' });
        if (busy !== requestId) return;
        side = { kind: 'translation', text: next };
        say('');
      } catch (e) {
        if (busy === requestId) say(`Перевод не получился. ${errorText(e)}`, 'bad');
      } finally {
        if (busy === requestId) busy = '';
        footer();
        aside();
      }
    }
    async function save(): Promise<void> {
      const texts = { ru: ru.value, en: en.value };
      if (!texts.ru.title || !texts.ru.body) { say('Нужны русское название и текст.', 'bad'); (texts.ru.title ? ru.body : ru.title).focus(); return; }
      const meta = { kind: kind.value as NoteKind, tags: list(tags.value, /,/), links: links.value, sources: list(sources.value, /\n/) };
      // Если английский не меняли, он не отправляется: главный процесс сам пометит его устаревшим.
      const withEn = texts.en.title && texts.en.body && !(doc && same(texts.en, doc.en)) ? { en: texts.en } : {};
      await guard(async () => {
        const next = doc ? await brain.saveNote({ id: doc.id, ru: texts.ru, ...withEn, ...meta }) : await brain.createNote({ ru: texts.ru, ...withEn, ...meta, category: category.value });
        doc = next;
        dirty = false;
        id = next.id;
        render(categories);
        say(next.stale ? 'Сохранено. Английский текст отстал: модели пока читают прежний.' : 'Сохранено на двух языках.', next.stale ? 'warn' : 'good');
      });
    }

    function footer(): void {
      const lag = enStale();
      foot.replaceChildren(status,
        h('div', { class: 'row' },
          busy ? h('button', { type: 'button', on: { click: () => { void brain.cancelTranslate(busy); busy = ''; footer(); } } }, h('span', { class: 'spin' }), 'Перевожу, отменить')
            : h('button', { type: 'button', class: lag && side.kind !== 'translation' ? 'primary' : '', on: { click: () => void translate() } }, 'Обновить английский'),
          h('button', { type: 'button', class: !lag && dirty ? 'primary' : '', disabled: !dirty || Boolean(busy), on: { click: () => void save() } }, lag && dirty ? 'Сохранить только русский' : 'Сохранить')));
    }
    function aside(): void {
      if (side.kind === 'translation') {
        const { text } = side;
        const take = () => { en.value = text; side = { kind: 'en' }; dirty = true; aside(); footer(); };
        right.replaceChildren(h('div', { class: 'lang-head' }, h('h2', {}, 'Предложенный английский'), h('div', { class: 'row' },
          h('button', { type: 'button', class: 'primary', on: { click: take } }, 'Взять перевод'), h('button', { type: 'button', on: { click: () => { side = { kind: 'en' }; aside(); footer(); } } }, 'Оставить прежний'))),
        h('div', { class: 'grow' }, diffView(flat(en.value), flat(text), true)));
        right.querySelector<HTMLElement>('.primary')?.focus();
      } else if (side.kind === 'history') void history();
      else {
        right.replaceChildren(h('div', { class: 'lang-head' }, h('h2', {}, 'Английский'), doc?.stale && same(en.value, doc.en) ? h('span', { class: 'tag warn' }, 'отстал от русского') : h('span', { class: 'soft' }, 'его читают модели'), en.view), ...en.nodes);
      }
    }
    async function history(): Promise<void> {
      if (!doc) return;
      const versions = await brain.noteVersions(doc.id), out = h('div', { class: 'grow' });
      const now = flat(ru.value);
      const show = (text: { ru: LangText; en: LangText }, restore: () => Promise<NoteDoc>, name: string) => out.replaceChildren(
        h('p', { class: 'soft' }, 'Зелёное вернётся, красное пропадёт.'), h('h3', {}, 'Русский'), diffView(now, flat(text.ru), true), h('h3', {}, 'Английский'), diffView(flat(en.value), flat(text.en), true),
        h('div', { class: 'row' }, act('undo', name, () => void guard(async () => {
          if (dirty && !confirm('Несохранённые правки пропадут. Вернуть эту версию?')) return;
          doc = await restore();
          dirty = false;
          side = { kind: 'en' };
          render(categories);
          say('Версия возвращена.', 'good');
        }), 'primary')));
      const pick = h('select', { 'aria-label': 'Версия' }, h('option', { value: '' }, 'Выберите версию'),
        ...(doc.original ? [h('option', { value: 'original' }, doc.baseChanged ? 'Встроенная, обновилась после вашей правки' : 'Встроенная')] : []),
        ...versions.map((v) => h('option', { value: v.versionId }, `${whenFull(v.at)}. ${ACTIONS[v.action]}`)));
      pick.addEventListener('change', () => void guard(async () => {
        const current = doc!;
        if (!pick.value) return out.replaceChildren();
        if (pick.value === 'original') return show(current.original!, () => brain.resetNote(current.id), 'Вернуть встроенный текст');
        const v: NoteVersion = await brain.noteVersion({ id: current.id, versionId: pick.value });
        show(v, () => brain.restoreNote({ id: current.id, versionId: v.versionId }), 'Вернуть эту версию');
      }));
      right.replaceChildren(h('div', { class: 'lang-head' }, h('h2', {}, 'Прошлые версии'), h('button', { type: 'button', on: { click: () => { side = { kind: 'en' }; aside(); } } }, 'Закрыть')),
        versions.length || doc.original ? pick : h('p', { class: 'soft' }, 'Прошлых версий пока нет: заметку ещё не меняли.'), out);
      if (doc.original) { pick.value = 'original'; pick.dispatchEvent(new Event('change')); }
      pick.focus();
    }
    async function remove(): Promise<void> {
      const current = doc!, own = current.origin === 'own';
      if (!confirm(own ? `Удалить «${current.ru.title}»? Агенты перестанут её видеть.` : `Скрыть «${current.ru.title}»? Агенты перестанут её видеть. Вернуть можно на экране «Заметки».`)) return;
      await guard(async () => { await brain.removeNote(current.id); dirty = false; context.go({ name: 'notes' }); });
    }

    const tag = !doc ? null : doc.origin === 'builtin' ? h('span', { class: 'tag' }, 'встроенная') : h('span', { class: 'tag' }, doc.origin === 'own' ? 'ваша' : 'встроенная, изменена вами');
    el.replaceChildren(
      head(doc ? 'Правка заметки' : 'Новая заметка', tag ?? 'Пишите по-русски. Английский текст для моделей приложение предложит само.', back(),
        doc && act('clock', 'История', () => { side = { kind: side.kind === 'history' ? 'en' : 'history' }; aside(); }), doc && iconButton('trash', doc.origin === 'own' ? 'Удалить заметку' : 'Скрыть заметку', () => void remove())),
      ...(doc?.baseChanged ? [h('div', { class: 'ask calm inset' }, h('div', {}, h('b', {}, 'Встроенный текст обновился после вашей правки'), h('p', {}, 'Сравните его со своим и решите, что оставить.')), h('button', { type: 'button', on: { click: () => { side = { kind: 'history' }; aside(); } } }, 'Сравнить'))] : []),
      h('div', { class: 'scroll editor' },
        h('div', { class: 'langs' }, h('div', { class: 'lang' }, h('div', { class: 'lang-head' }, h('h2', {}, 'Русский'), h('span', { class: 'soft' }, 'его видите вы'), ru.view), ...ru.nodes), right),
        h('details', { class: 'meta', open: !doc }, h('summary', {}, 'Категория, связи и источники'),
          h('div', { class: 'meta-grid' }, field('Категория', category, doc ? 'У готовой заметки не меняется.' : undefined), field('Вид', kind), field('Метки', tags, 'Через запятую'), field('Источники', sources, 'Адреса, по одному в строке'), links.node))),
      foot);
    aside();
    footer();
    if (!doc) ru.title.focus();
    if (saveKey) el.removeEventListener('keydown', saveKey);
    saveKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); if (dirty && !busy) void save(); } };
    el.addEventListener('keydown', saveKey);
  }
  let saveKey: ((e: KeyboardEvent) => void) | undefined;
  return { draw, leave: () => {
    if (dirty && !confirm('Уйти без сохранения? Правки в этой заметке пропадут.')) return false;
    if (busy) void brain.cancelTranslate(busy);
    if (saveKey) el.removeEventListener('keydown', saveKey);
    return true;
  } };
}

/** Предложение агента: оба языка рядом, человек принимает, правит или отклоняет. */
function review(el: HTMLElement, context: Context, id: string): Screen {
  let editing = false, touched = false;
  const status = h('p', { class: 'state bad', role: 'alert' });
  async function draw(): Promise<void> {
    const p = (await brain.proposals()).find((x) => x.id === id);
    if (!p) return el.replaceChildren(head('Предложение уже разобрано', '', act('back', 'К заметкам', () => context.go({ name: 'notes' }))));
    const old = p.type === 'edit' ? await brain.noteDoc(p.noteId) : null;
    render(p, old);
  }
  function render(p: NoteProposal, old: NoteDoc | null): void {
    const agent = context.world.agents.get(p.agentId);
    const ru = langField('Русский', p.ru ?? old?.ru ?? EMPTY, () => { touched = true; }), en = langField('Английский', p.en ?? old?.en ?? EMPTY, () => { touched = true; });
    const side = (title: string, hint: string, field: typeof ru, text: LangText | undefined, before: LangText | undefined, missing: string) => h('div', { class: 'lang' },
      h('div', { class: 'lang-head' }, h('h2', {}, title), h('span', { class: 'soft' }, hint), editing && field.view),
      ...(editing ? field.nodes : [!text ? h('p', { class: 'ask calm' }, missing) : before ? diffView(flat(before), flat(text), true) : h('div', { class: 'markdown shown' }, h('h2', {}, text.title), renderMarkdown(text.body))]));
    const decide = async (job: () => Promise<unknown>, next: () => void) => { try { await job(); next(); } catch (e) { status.textContent = errorText(e); } };
    const list = () => { touched = false; context.go({ name: 'notes' }); };
    const accept = () => decide(() => brain.acceptProposal({ proposalId: p.id, ...(editing && { ru: ru.value, ...(en.value.title && en.value.body && { en: en.value }) }) }), list);
    const needRu = !p.ru && p.type === 'new';
    el.replaceChildren(
      head(p.type === 'new' ? 'Новая заметка от агента' : `Правка заметки «${old?.ru.title ?? p.noteId}»`,
        h('span', { class: 'by' }, agent ? stateMark(agent) : icon('plug'), agent ? agent.title : p.agentId === 'mcp' ? 'Внешний агент' : 'Агент удалён', `, ${when(p.createdAt)}`), act('back', 'К заметкам', () => { if (screen.leave!()) list(); })),
      h('div', { class: 'scroll editor' },
        h('div', { class: 'ask calm why' }, h('div', {}, h('b', {}, 'Зачем'), h('p', {}, p.reason))),
        h('div', { class: 'langs' }, side('Русский', 'его видите вы', ru, p.ru, old?.ru, needRu ? 'Агент прислал только английский. Нажмите «Поправить» и впишите русский текст.' : 'Русский текст агент не менял.'),
          side('Английский', 'его прочитают модели', en, p.en, old?.en, p.type === 'new' ? 'Агент прислал только русский. После принятия английский нужно будет обновить.' : 'Английский агент не менял. После принятия он отстанет от русского.')),
        h('p', { class: 'soft about' }, kindMark(p.meta.kind), KINDS[p.meta.kind].title, p.meta.tags.length ? `. Метки: ${p.meta.tags.join(', ')}` : '', p.meta.links.length ? `. Связана: ${p.meta.links.map((l) => noteRef(l)?.title ?? l).join(', ')}` : ''),
        p.meta.sources.length > 0 && h('ul', { class: 'sources' }, ...p.meta.sources.map((s) => h('li', {}, h('a', { href: s }, s))))),
      h('footer', { class: 'foot' }, status, h('div', { class: 'row' },
        h('button', { type: 'button', class: 'danger', on: { click: () => void decide(() => brain.rejectProposal(p.id), list) } }, 'Отклонить'),
        !editing && h('button', { type: 'button', on: { click: () => { editing = true; render(p, old); el.querySelector<HTMLElement>('textarea')?.focus(); } } }, 'Поправить'),
        h('button', { type: 'button', class: 'primary', disabled: needRu && !editing, on: { click: () => void accept() } }, editing ? 'Принять с моими правками' : p.type === 'new' ? 'Добавить в базу' : 'Принять правку'))));
  }
  const screen: Screen = { draw, leave: () => !touched || confirm('Уйти без сохранения? Ваши поправки пропадут, само предложение останется.') };
  return screen;
}

/** Что ждёт решения, что человек поменял сам и что скрыл. */
function overview(el: HTMLElement, context: Context): Screen {
  let run = 0;
  async function draw(): Promise<void> {
    const mine = ++run;
    const [proposals, changed, removed] = await Promise.all([brain.proposals(), brain.changedNotes(), brain.removedNotes()]);
    if (mine !== run) return;
    context.badges({ proposals: proposals.length });
    const create = () => context.go({ name: 'notes', create: true });
    const row = (mark: Node, title: string, text: string, run: () => void, ...extra: (Node | false)[]) => h('li', {}, h('button', { type: 'button', class: 'line', on: { click: run } }, mark, h('span', {}, h('b', {}, title), h('small', {}, text))), ...extra);
    const section = (title: string, rows: HTMLElement[]) => (rows.length ? [h('section', {}, h('h2', {}, title), h('ul', { class: 'lines' }, ...rows))] : []);
    const stale = changed.filter((n) => n.stale).length;
    el.replaceChildren(
      head('Заметки', proposals.length ? `Агенты предложили: ${plural(proposals.length, 'заметку', 'заметки', 'заметок')}` : stale ? `Английский текст отстал: ${stale}` : 'Правила, по которым работают агенты', act('plus', 'Новая заметка', create, 'primary')),
      proposals.length + changed.length + removed.length
        ? h('div', { class: 'scroll sheet wide' },
          ...section('Предложения агентов', proposals.map((p) => {
            const agent = context.world.agents.get(p.agentId);
            return row(agent ? stateMark(agent) : icon('plug'), p.ru?.title ?? p.en?.title ?? p.noteId, p.reason, () => context.go({ name: 'notes', proposal: p.id }), h('span', { class: 'tag' }, p.type === 'new' ? 'новая' : 'правка'));
          })),
          ...section('Ваши и изменённые', changed.map((n) => row(noteRef(n.id) ? kindMark(noteRef(n.id)!.kind) : icon('edit'), n.title, `${n.origin === 'own' ? 'Ваша заметка' : 'Встроенная, изменена вами'}, ${when(n.at)}`, () => context.go({ name: 'notes', edit: n.id }),
            n.stale && h('span', { class: 'tag warn' }, 'английский отстал'), n.baseChanged && h('span', { class: 'tag' }, 'встроенная обновилась')))),
          ...section('Скрытые', removed.map((n) => row(icon('eye'), n.title, 'Агенты её не видят', () => void brain.resetNote(n.id).then(draw), h('button', { type: 'button', on: { click: () => void brain.resetNote(n.id).then(draw) } }, 'Вернуть')))))
        : blank('book', 'Всё как в поставке', 'Здесь появятся предложения агентов и заметки, которые вы создали или поправили. Чтобы поправить готовую, откройте её в галактике и нажмите «Править».', act('plus', 'Новая заметка', create)));
  }
  const refresh = () => { if (el.isConnected && !el.hidden) void draw(); };
  onBase = refresh;
  return { draw, leave: () => { onBase = () => {}; return true; } };
}
let onBase = () => {};
/** База или предложения изменились: список обновляется, открытая правка остаётся как есть. */
export const baseChanged = (): void => onBase();
