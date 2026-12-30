import { $, brain, h, kindMark, notesCount, shortcut } from './dom';
import { noteRef } from './notes';

const input = $<HTMLInputElement>('search');
const results = $('results');

/** Поиск по базе: найденное сразу светится в галактике. */
export function initSearch(on: { hits(ids: string[] | null): void; open(id: string): void; peek(id: string | null): void }): void {
  let run = 0, active = -1;
  $('search-key').textContent = shortcut('K');

  const options = () => [...results.querySelectorAll<HTMLElement>('[role=option]')];
  const mark = (i: number) => {
    const list = options();
    active = list.length ? (i + list.length) % list.length : -1;
    list.forEach((o, k) => o.setAttribute('aria-selected', String(k === active)));
    list[active]?.scrollIntoView({ block: 'nearest' });
    on.peek(list[active]?.dataset.peek ?? null);
    if (active < 0) input.removeAttribute('aria-activedescendant');
    else input.setAttribute('aria-activedescendant', list[active].id);
  };
  const show = (open: boolean) => {
    results.hidden = !open;
    if (!open) on.peek(null);
    input.setAttribute('aria-expanded', String(open));
  };
  const choose = (id: string) => { show(false); on.open(id); };

  async function search(): Promise<void> {
    const mine = ++run, query = input.value.trim();
    const hits = query ? await brain.search(query) : [];
    if (mine !== run) return;
    results.replaceChildren(...hits.map((hit, i) => {
      const ref = noteRef(hit.id);
      const row = h('li', {
        id: `hit-${i}`, role: 'option', 'aria-selected': 'false', 'data-peek': hit.id,
        // Мышь и стрелки двигают один и тот же выбор: в списке не бывает двух подсвеченных строк.
        on: { pointerdown: (e: Event) => e.preventDefault(), pointermove: () => { if (active !== i) mark(i); }, click: () => choose(hit.id) },
      }, kindMark(hit.kind), h('span', {}, hit.title, h('small', {}, ref?.category ?? hit.category)));
      row.style.setProperty('--c', ref?.color ?? '');
      return row;
    }));
    if (query && !hits.length) results.append(h('li', { class: 'none' }, `По запросу «${query}» ничего нет. Попробуйте другое слово.`));
    $('search-status').textContent = query ? `Найдено: ${notesCount(hits.length)}` : '';
    on.hits(query ? hits.map((x) => x.id) : null);
    show(Boolean(query) && document.activeElement === input);
    if (!results.hidden) mark(hits.length ? 0 : -1);
  }

  input.addEventListener('input', () => void search());
  input.addEventListener('focus', () => { if (input.value.trim() && results.childElementCount) show(true); });
  input.addEventListener('blur', () => show(false));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); show(true); mark(active + (e.key === 'ArrowDown' ? 1 : -1)); }
    else if (e.key === 'Enter') options()[active]?.click();
    else if (e.key === 'Escape') {
      e.preventDefault();
      if (input.value) { input.value = ''; void search(); } else input.blur();
    }
  });
}
export const focusSearch = (): void => { input.focus(); input.select(); };
export function clearSearch(): void {
  if (!input.value) return;
  input.value = '';
  input.dispatchEvent(new Event('input'));
}
