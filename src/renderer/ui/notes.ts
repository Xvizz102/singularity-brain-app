import type { Graph, NoteKind } from '../../shared/types';
import { h } from './dom';

export interface NoteRef { id: string; title: string; kind: NoteKind; category: string; color: string }

let refs = new Map<string, NoteRef>();

/** Справочник заметок для ссылок в ответах, поиске и связях. */
export function indexNotes(graph: Graph): void {
  const cats = new Map(graph.categories.map((c) => [c.id, c]));
  refs = new Map(graph.nodes.map((n) => {
    const c = cats.get(n.category);
    return [n.id, { id: n.id, title: n.title, kind: n.kind, category: c?.title ?? n.category, color: c?.color ?? '#a98bff' }];
  }));
}
export const noteRef = (id: string): NoteRef | undefined => refs.get(id);

/** Клик ловит общий обработчик в main.ts по data-note. */
export function noteLink(ref: NoteRef, text = ref.title): HTMLButtonElement {
  const button = h('button', { type: 'button', class: 'note-link', 'data-note': ref.id, title: `${ref.category}: ${ref.title}` }, h('i'), text);
  button.style.setProperty('--c', ref.color);
  return button;
}

/** id в скобках ссылка всегда, а голое слово только с дефисом: иначе ссылками станут обычные слова. */
const ID = /\[([a-z0-9]+(?:-[a-z0-9]+)*)\]|(?<![\w/.-])([a-z0-9]+(?:-[a-z0-9]+)+)(?![\w/-])/g;

/** Превращает id известных заметок в очищенном тексте в кнопки. */
export function linkNotes(root: DocumentFragment | HTMLElement): void {
  for (const code of root.querySelectorAll('code')) {
    const ref = code.closest('pre, a') ? undefined : refs.get(code.textContent ?? '');
    if (ref) code.replaceWith(chip(code, ref));
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  for (const text of texts) {
    if (text.parentElement?.closest('pre, code, a, button')) continue;
    const parts: (string | Node)[] = [];
    let from = 0;
    for (const m of text.data.matchAll(ID)) {
      const ref = refs.get(m[1] ?? m[2]);
      if (!ref) continue;
      parts.push(text.data.slice(from, m.index), chip(text, ref));
      from = m.index + m[0].length;
    }
    if (parts.length) text.replaceWith(...parts, text.data.slice(from));
  }
  tidy(root);
}

/** Скобки вокруг кнопки лишние, а знак после неё не должен уезжать на новую строку. */
function tidy(root: DocumentFragment | HTMLElement): void {
  for (const link of root.querySelectorAll('.note-link')) {
    const before = link.previousSibling, after = link.nextSibling;
    if (!(after instanceof Text)) continue;
    if (before instanceof Text && before.data.endsWith('(') && after.data.startsWith(')')) {
      before.data = before.data.slice(0, -1);
      after.data = after.data.slice(1);
    }
    const mark = /^[.,;:!?)»]+/.exec(after.data)?.[0];
    if (!mark) continue;
    after.data = after.data.slice(mark.length);
    const pair = h('span', { class: 'glue' });
    link.replaceWith(pair);
    pair.append(link, mark);
  }
}

/** Если название уже стоит рядом, повторять его незачем: хватает id. */
function chip(near: Node, ref: NoteRef): HTMLButtonElement {
  const block = near.parentElement?.closest('p, li, td, h1, h2, h3, h4');
  return noteLink(ref, block?.textContent?.toLowerCase().includes(ref.title.toLowerCase()) ? ref.id : ref.title);
}
