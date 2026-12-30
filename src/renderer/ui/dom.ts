import type { Api } from '../../preload';
import type { NoteKind } from '../../shared/types';

declare global { interface Window { brain: Api } }
export const brain = window.brain;

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

type Child = Node | string | false | null | undefined;
type Props = { class?: string; on?: Record<string, (e: any) => void> } & Record<string, unknown>;

/** Короткая запись createElement: строки попадают в текст, а не в разметку. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (key === 'on') for (const [name, fn] of Object.entries(props.on!)) node.addEventListener(name, fn);
    else if (key === 'class') node.className = String(value);
    else if (key in node && key !== 'list') (node as any)[key] = value;
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  node.append(...children.filter((c): c is Node | string => c !== false && c != null));
  return node;
}

const ICONS = {
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5 20 20',
  settings: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M8 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  hide: 'M5 5v14M10 12h10M16 8l4 4-4 4',
  chat: 'M5 5h14v11h-8l-4 3.5V16H5z',
  down: 'M6 9l6 6 6-6',
  send: 'M12 19V5M6 11l6-6 6 6',
  stop: 'M8 8h8v8H8z',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7',
  cross: 'M7 7l10 10M17 7 7 17',
  book: 'M5 5h6l1 1.5L13 5h6v13h-6l-1 1.5-1-1.5H5zM12 6.5v13',
  list: 'M10 7h9M10 12h9M10 17h9M5 7l1 1 1.5-2M5 12l1 1 1.5-2M5 17l1 1 1.5-2',
  folder: 'M4 7V5.5h5l2 2h9V19H4z',
  key: 'M14.5 4.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10M11 13l-7 7M7 17l2 2',
  plug: 'M9 4v5M15 4v5M6.5 9h11v3a5.5 5.5 0 0 1-11 0zM12 17.5V21',
  code: 'M9 8l-4 4 4 4M15 8l4 4-4 4',
  eye: 'M3 12c3-5 6-7 9-7s6 2 9 7c-3 5-6 7-9 7s-6-2-9-7M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5',
  orbit: 'M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M12 7c5 0 9 2.2 9 5s-4 5-9 5-9-2.2-9-5 4-5 9-5',
  fly: 'M20 4 3.5 11l6.5 3 3 6.5zM10 14l4-4',
  target: 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12M12 3v5M12 16v5M3 12h5M16 12h5',
  film: 'M4 6h16v12H4zM10 9.5v5l4.5-2.5z',
  refresh: 'M19 12a7 7 0 1 1-2-5l2 2M19 4.5V9h-4.5',
  alert: 'M12 4 3 19.5h18zM12 10v4.5M12 17v.5',
} as const;
export type IconName = keyof typeof ICONS;

export function icon(name: IconName): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

/** Кнопка-иконка: подпись видит и скринридер, и мышь. */
export function label(button: HTMLElement, name: IconName, text: string, key = ''): void {
  button.replaceChildren(icon(name));
  button.setAttribute('aria-label', text);
  button.title = key ? `${text} (${key})` : text;
}

export const KINDS: Record<NoteKind, { title: string; icon: IconName }> = {
  do: { title: 'Делать', icon: 'check' },
  dont: { title: 'Не делать', icon: 'cross' },
  reference: { title: 'Справка', icon: 'book' },
  checklist: { title: 'Чек-лист', icon: 'list' },
};
export const kindMark = (kind: NoteKind): HTMLElement => h('span', { class: `kind ${kind}`, title: KINDS[kind].title }, icon(KINDS[kind].icon));

export const isMac = navigator.platform.startsWith('Mac');
export const shortcut = (key: string): string => (isMac ? `⌘${key}` : `Ctrl+${key}`);

/** Копирует через событие copy: разрешения странице не нужны, они в приложении запрещены. */
export function copyText(text: string): boolean {
  let done = false;
  const put = (e: ClipboardEvent) => { e.clipboardData?.setData('text/plain', text); e.preventDefault(); e.stopImmediatePropagation(); done = true; };
  document.addEventListener('copy', put, { capture: true, once: true });
  document.execCommand('copy');
  document.removeEventListener('copy', put, { capture: true });
  return done;
}

export function copyButton(what: string, text: () => string): HTMLButtonElement {
  const button = h('button', { type: 'button', class: 'copy', 'aria-label': what }, icon('copy'), 'Копировать');
  let timer = 0;
  button.addEventListener('click', () => {
    const ok = copyText(text());
    button.replaceChildren(icon(ok ? 'check' : 'alert'), ok ? 'Скопировано' : 'Не скопировалось');
    clearTimeout(timer);
    timer = window.setTimeout(() => button.replaceChildren(icon('copy'), 'Копировать'), 1600);
  });
  return button;
}

const rules = new Intl.PluralRules('ru');
/** plural(3, 'заметка', 'заметки', 'заметок') */
export function plural(n: number, one: string, few: string, many: string): string {
  const form = rules.select(n);
  return `${n} ${form === 'one' ? one : form === 'few' ? few : many}`;
}
export const notesCount = (n: number): string => plural(n, 'заметка', 'заметки', 'заметок');
