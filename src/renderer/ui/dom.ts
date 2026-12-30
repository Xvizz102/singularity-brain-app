import type { Api } from '../../preload';
import type { AgentState } from '../../shared/agents';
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
  stop: 'M7 7h10v10H7z',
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
  more: 'M6 12h.01M12 12h.01M18 12h.01',
  right: 'M9 6l6 6-6 6',
  back: 'M19 12H5M11 6l-6 6 6 6',
  side: 'M4 5h16v14H4zM9.5 5v14',
  tree: 'M6 4.5v11a3 3 0 0 0 3 3h3M6 9h6M14 6.5h5v5h-5zM14 16h5v5h-5z',
  diff: 'M7 4v8M3 8h8M13 18h8M18 5 6 20',
  terminal: 'M4 5h16v14H4zM7.5 9.5l3 2.5-3 2.5M13 15h3.5',
  sliders: 'M4 8h10M18 8h2M4 16h2M10 16h10M16 6v4M8 14v4',
  spark: 'M12 3.5l2 6.5 6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2z',
  edit: 'M4.5 19.5l1-4.5L16 4.5l3.5 3.5L9 18.5zM13.5 7l3.5 3.5',
  undo: 'M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4',
  play: 'M8 5.5v13l10.5-6.5z',
  clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v4.5l3 2',
  ship: 'M20 4c-6 0-10 3-12 8l4 4c5-2 8-6 8-12M8 12l-4 1 3-5 3-.5M12 16l-1 4 5-3 .5-3M5 19l2-2',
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

export const agentsCount = (n: number): string => plural(n, 'агент', 'агента', 'агентов');

// --- Агенты ---
export const STATES: Record<AgentState, string> = {
  idle: 'Свободен', working: 'Работает', needs_you: 'Ждёт вас', done: 'Готово', failed: 'Ошибка', stopped: 'Остановлен',
};
/** Цвет агента один и тот же в списке, в чате и у корабля. Зелёного, красного и янтарного тут нет: они заняты состояниями. */
const HUES = ['#7cc7ff', '#ff94c8', '#c5a3ff', '#74e6dc', '#a6b8ff', '#f0a3ff', '#ffc2a1'];
export function agentColor(id: string): string {
  let n = 0;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return HUES[n % HUES.length];
}
/** Знак состояния: форма говорит, что происходит, цвет ядра говорит, чей это агент. */
export function stateMark(agent: { id: string; state: AgentState }, fresh = false): HTMLElement {
  const mark = h('span', { class: `mark ${agent.state}${fresh ? ' fresh' : ''}`, title: STATES[agent.state] },
    agent.state === 'done' ? icon('check') : agent.state === 'failed' ? icon('cross') : h('i'));
  mark.style.setProperty('--c', agentColor(agent.id));
  return mark;
}

/** 1 240 000 токенов читаются хуже, чем 1,2 млн. */
export function tokens(n: number): string {
  if (n < 1000) return String(n);
  const [value, unit] = n < 999_500 ? [n / 1000, 'тыс.'] : [n / 1e6, 'млн'];
  return `${value.toLocaleString('ru', { maximumFractionDigits: value < 10 ? 1 : 0 })} ${unit}`;
}
export function elapsed(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s} с` : s < 3600 ? `${Math.floor(s / 60)} мин` : `${Math.floor(s / 3600)} ч ${Math.floor((s % 3600) / 60)} мин`;
}
const time = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit' }), day = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short' });
/** Сегодня: время, раньше: число и месяц. */
export const when = (at: number): string => (new Date(at).toDateString() === new Date().toDateString() ? time : day).format(at);
export const whenFull = (at: number): string => `${day.format(at)}, ${time.format(at)}`;

/** Кнопка с иконкой и текстом. */
export const act = (name: IconName, text: string, run: () => void, cls = ''): HTMLButtonElement =>
  h('button', { type: 'button', class: `act ${cls}`, on: { click: run } }, icon(name), text);
export function iconButton(name: IconName, text: string, run: (e: MouseEvent) => void, key = ''): HTMLButtonElement {
  const button = h('button', { type: 'button', class: 'icon', on: { click: run } });
  label(button, name, text, key);
  return button;
}
/** Текст ошибки из главного процесса: без обёртки Electron, а ошибки проверки полей без JSON. */
export function errorText(e: unknown): string {
  const text = String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (\w*Error: )?/, '');
  if (!text.startsWith('[')) return text;
  try { return (JSON.parse(text) as { message: string }[]).map((x) => x.message).join('. '); } catch { return text; }
}
