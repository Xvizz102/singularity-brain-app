import type { NoteDoc } from '../../shared/knowledge-ipc';
import { renderMarkdown } from '../markdown';
import type { World } from '../world';
import { $, h, icon, stateMark, tokens, when } from './dom';
import { noteLink, noteRef } from './notes';

const ORIGIN = { builtin: '', edited: 'изменён вами', own: 'ваш' };
/** Что раскрыто сразу: по этим разделам видно, тот ли это скилл. Остальное по клику. */
const FIRST = 2;

/** Панель скилла: ветка, цена, разделы со сворачиванием, кто читал и что рядом. section: id раздела, который открыть. */
export function renderNote(doc: NoteDoc, world: World, open: (agentId: string) => void, section?: string): void {
  const ref = noteRef(doc.id);
  const branch = h('span', { class: 'branch' }, h('i'), ref?.category ?? doc.category);
  branch.style.setProperty('--c', ref?.color ?? 'var(--edge)');
  $('note-meta').replaceChildren(branch, h('span', { title: 'Столько токенов потратит модель, если прочитает скилл целиком' }, `${tokens(doc.tokens)} ток.`), ORIGIN[doc.origin] && h('span', {}, ORIGIN[doc.origin]));
  $('note-title').textContent = doc.title;
  $('note-body').className = 'sections';
  $('note-body').replaceChildren(h('p', { class: 'lead' }, doc.description), ...doc.sections.map((s, i) => h('details', { 'data-section': s.id, open: section ? s.id === section : i < FIRST },
    h('summary', {}, h('span', {}, s.title), h('small', {}, `${tokens(s.tokens)} ток.`)), h('div', { class: 'markdown' }, renderMarkdown(s.body.replace(/^\s*#{1,3} .*\n+/, ''))))));

  const links = (title: string, ids: string[]) => { const known = ids.flatMap((id) => noteRef(id) ?? []); return known.length ? [h('h2', {}, title), h('div', { class: 'links' }, ...known.map((r) => noteLink(r)))] : []; };
  const readers = [...(world.readers.get(doc.id) ?? [])].flatMap(([id, r]) => { const agent = world.agents.get(id); return agent ? [{ agent, ...r }] : []; }).sort((a, b) => b.at - a.at);
  const named = (ids: Set<string>) => doc.sections.filter((s) => ids.has(s.id)).map((s) => s.title).join(', ');
  $('note-extra').replaceChildren(
    ...(readers.length ? [h('h2', {}, 'Кто читал'), h('ul', { class: 'readers' }, ...readers.slice(0, 8).map((r) => h('li', {}, h('button', { type: 'button', on: { click: () => open(r.agent.id) } }, stateMark(r.agent), h('span', {}, world.name(r.agent)), h('small', {}, when(r.at))), named(r.sections) && h('p', {}, named(r.sections)))))] : []),
    ...(doc.references.length ? [h('h2', {}, 'Открываются по условию'), h('ul', { class: 'refs' }, ...doc.references.map((r) => h('li', {}, icon('book'), h('span', {}, r.title), h('small', {}, `${tokens(r.tokens)} ток.`))))] : []),
    ...links('Ссылается на', doc.links), ...links('На него ссылаются', doc.backlinks),
    ...(doc.sources.length ? [h('h2', {}, 'Источники'), h('ul', { class: 'sources' }, ...doc.sources.map((s) => h('li', {}, h('a', { href: s }, s.replace(/^https?:\/\/(www\.)?/, '')))))] : []),
  );
  const panel = $('note');
  const target = section && $('note-body').querySelector<HTMLElement>(`[data-section="${CSS.escape(section)}"]`);
  panel.querySelector('.scroll')!.scrollTop = 0;
  if (target) target.scrollIntoView({ block: 'start' });
  // Перезапуск появления текста: видно, что скилл сменился.
  panel.classList.remove('fresh');
  void panel.offsetWidth;
  panel.classList.add('fresh');
}
