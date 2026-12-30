import { diffWordsWithSpace, structuredPatch } from 'diff';
import { h } from './dom';

export interface Line { kind: 'same' | 'add' | 'del'; text: string; old?: number; now?: number; parts?: { text: string; hit: boolean }[] }
export interface FileDiff { hunks: Line[][]; added: number; removed: number; /** Слишком велик, чтобы сравнивать. */ huge?: boolean }

const LIMIT = 400_000;

/** Построчная разница с тремя строками вокруг. В парных строках отмечены изменённые слова. */
export function diffLines(before: string, after: string): FileDiff {
  if (before.length + after.length > LIMIT) return { hunks: [], added: 0, removed: 0, huge: true };
  const patch = structuredPatch('a', 'b', before, after, '', '', { context: 3, timeout: 1500 });
  if (!patch) return { hunks: [], added: 0, removed: 0, huge: true };
  let added = 0, removed = 0;
  const hunks = patch.hunks.map((hunk) => {
    let old = hunk.oldStart, now = hunk.newStart;
    const lines: Line[] = [];
    for (const raw of hunk.lines) {
      const text = raw.slice(1);
      if (raw[0] === '+') { added++; lines.push({ kind: 'add', text, now: now++ }); }
      else if (raw[0] === '-') { removed++; lines.push({ kind: 'del', text, old: old++ }); }
      else if (raw[0] === ' ') lines.push({ kind: 'same', text, old: old++, now: now++ });
    }
    pair(lines);
    return lines;
  });
  return { hunks, added, removed };
}

/** Удалённые и добавленные подряд строки сравниваются по словам, если их поровну. */
function pair(lines: Line[]): void {
  for (let i = 0; i < lines.length; i++) {
    let dels = 0, adds = 0;
    while (lines[i + dels]?.kind === 'del') dels++;
    while (dels && lines[i + dels + adds]?.kind === 'add') adds++;
    if (dels && dels === adds) for (let k = 0; k < dels; k++) {
      const a = lines[i + k], b = lines[i + dels + k];
      if (a.text.length + b.text.length > 4000) continue;
      const words = diffWordsWithSpace(a.text, b.text), same = words.filter((w) => !w.added && !w.removed).reduce((n, w) => n + w.value.length, 0);
      // Если общего почти нет, подсветка слов только мешает.
      if (same * 3 < Math.max(a.text.length, b.text.length)) continue;
      a.parts = words.filter((w) => !w.added).map((w) => ({ text: w.value, hit: Boolean(w.removed) }));
      b.parts = words.filter((w) => !w.removed).map((w) => ({ text: w.value, hit: Boolean(w.added) }));
    }
    i += Math.max(dels + adds - 1, 0);
  }
}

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
