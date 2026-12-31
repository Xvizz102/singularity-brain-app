import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { copyButton, h } from './ui/dom';
import { linkNotes } from './ui/notes';

/** Флажки списка дел рисуются знаком: поля ввода очистка вырезает. */
marked.use({ renderer: { checkbox: ({ checked }) => (checked ? '☑ ' : '☐ ') } });

/** Markdown от модели и из базы всегда проходит очистку. Картинки запрещены: через них утекают данные. */
export function renderMarkdown(source: string): DocumentFragment {
  const clean = DOMPurify.sanitize(marked.parse(source, { async: false }), {
    RETURN_DOM_FRAGMENT: true,
    FORBID_TAGS: ['img', 'style', 'form', 'input', 'button', 'textarea', 'select', 'video', 'audio', 'iframe', 'svg', 'math'],
    FORBID_ATTR: ['style', 'id', 'class', 'name'],
  }) as DocumentFragment;
  // Наши кнопки добавляются после очистки и только из текста.
  linkNotes(clean);
  for (const pre of clean.querySelectorAll('pre')) {
    const box = h('div', { class: 'code' });
    pre.replaceWith(box);
    pre.tabIndex = 0;
    box.append(copyButton('Копировать код', () => (pre.textContent ?? '').replace(/\n$/, '')), pre);
  }
  for (const table of clean.querySelectorAll('table')) {
    const box = h('div', { class: 'table', tabIndex: 0 });
    table.replaceWith(box);
    box.append(table);
  }
  return clean;
}
