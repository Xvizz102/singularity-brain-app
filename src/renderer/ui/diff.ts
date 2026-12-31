import { diffLines } from '../diff';
import { h } from './dom';

const SIGN = { same: ' ', add: '+', del: '−' };
const SPOKEN = { same: '', add: 'добавлено: ', del: 'удалено: ' };
/** Текст переносится: для заметок и узких окон это удобнее боковой прокрутки. */
export function diffView(before: string, after: string, prose = false): HTMLElement {
  const diff = diffLines(before, after);
  if (diff.huge) return h('p', { class: 'soft' }, 'Файл слишком большой, чтобы показать разницу здесь.');
  if (!diff.hunks.length) return h('p', { class: 'soft' }, 'Тексты совпадают.');
  return h('div', { class: `diff${prose ? ' prose' : ''}`, tabIndex: 0, role: 'group', 'aria-label': 'Разница' }, ...diff.hunks.map((lines) => h('div', { class: 'hunk' }, ...lines.map((l) => h('div', { class: l.kind },
    !prose && h('span', { class: 'no', 'aria-hidden': 'true' }, String(l.now ?? l.old ?? '')),
    h('span', { class: 'sign', 'aria-hidden': 'true' }, SIGN[l.kind]),
    h('span', { class: 'line' }, l.kind !== 'same' && h('span', { class: 'sr' }, SPOKEN[l.kind]), ...(l.parts ?? [{ text: l.text, hit: false }]).map((p) => (p.hit ? h('mark', {}, p.text) : p.text))))))));
}
