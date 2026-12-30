import type { Note } from '../../shared/types';
import { renderMarkdown } from '../markdown';
import { $, h, kindMark, KINDS } from './dom';
import { noteLink, noteRef } from './notes';

export function renderNote(note: Note): void {
  const ref = noteRef(note.id);
  $('note-meta').replaceChildren(kindMark(note.kind), h('b', { class: note.kind }, KINDS[note.kind].title), h('span', {}, ref?.category ?? note.category));
  $('note-title').textContent = note.title;
  const body = $('note-body');
  body.replaceChildren(renderMarkdown(note.body));
  body.className = `markdown ${note.kind}`;
  for (const title of body.querySelectorAll('h2')) {
    if (title.textContent === 'Хорошо') title.classList.add('good');
    if (title.textContent === 'Плохо') title.classList.add('bad');
  }
  const related = note.links.flatMap((id) => noteRef(id) ?? []);
  $('note-extra').replaceChildren(
    ...(related.length && note.kind !== 'checklist' ? [h('h2', {}, 'Связанные заметки'), h('div', { class: 'links' }, ...related.map((r) => noteLink(r)))] : []),
    ...(note.sources.length ? [h('h2', {}, 'Источники'), h('ul', { class: 'sources' }, ...note.sources.map((s) => h('li', {}, h('a', { href: s }, s.replace(/^https?:\/\/(www\.)?/, '')))))] : []),
  );
  const panel = $('note');
  panel.querySelector('.scroll')!.scrollTop = 0;
  // Перезапуск появления текста: видно, что заметка сменилась.
  panel.classList.remove('fresh');
  void panel.offsetWidth;
  panel.classList.add('fresh');
}
