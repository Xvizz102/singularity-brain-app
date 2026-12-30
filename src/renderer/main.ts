import type { Graph } from '../shared/types';
import { mountGalaxy } from './galaxy';
import { mountList } from './galaxy/fallback';
import type { CameraMode, GalaxyHandle, Insets, Quality } from './galaxy/types';
import { CameraBar } from './ui/camera';
import { ChatPanel } from './ui/chat';
import { $, brain, h, icon, label, notesCount, shortcut } from './ui/dom';
import { ModelPicker } from './ui/models';
import { renderNote } from './ui/note';
import { indexNotes } from './ui/notes';
import { Panels } from './ui/panels';
import { clearSearch, focusSearch, initSearch } from './ui/search';
import { SettingsDialog } from './ui/settings';
import { initUpdates, updateNotice } from './ui/updates';
import { welcome } from './ui/welcome';
import './style.css';

const initial = await brain.graph();
let graph: Graph = initial.graph;
let errors = initial.errors;
let insets: Insets = { left: 0, right: 0, top: 0, bottom: 0 };
let galaxy: GalaxyHandle | undefined;
let flat = false;
let openNote: string | null = null;

/** Что подсвечено: найденное важнее прочитанного, пока открыт поиск. */
const read = new Set<string>();
let hits: string[] | null = null;

indexNotes(graph);
const panels = new Panels((next) => { insets = next; galaxy?.setInsets(next); });

// --- Сцена ---
const camera = new CameraBar((mode) => {
  galaxy?.setCameraMode(mode);
  // Клавиши полёта слушает сама сцена, поэтому фокус переходит к ней и не остаётся в чате.
  if (mode === 'free') $('galaxy').querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
});
const quality = () => localStorage.getItem('quality') ?? 'auto';
function mount(): void {
  const old = galaxy;
  old?.dispose();
  const on = { select: (id: string | null) => void showNote(id, false), camera: (mode: CameraMode) => camera.sync(mode) };
  try {
    galaxy = mountGalaxy($('galaxy'), graph, on, { quality: quality() as Quality | 'auto', insets, cameraMode: camera.mode, cameraSpeed: camera.speed, intro: !old });
    flat = false;
  } catch {
    galaxy = mountList($('galaxy'), graph, on, insets);
    flat = true;
  }
  camera.show(!flat);
  light();
  if (openNote) galaxy.focus(openNote);
}

function light(): void {
  galaxy?.highlight(hits ?? [...read]);
  notices();
}

function onRead(ids: string[]): void {
  for (const id of ids) read.add(id);
  light();
  galaxy?.read(ids);
}

/** Наведение на строку поиска или ссылку зажигает ту же заметку в сцене. */
let peeked: string | null = null;
function peek(id: string | null): void {
  if (id === peeked) return;
  peeked = id;
  galaxy?.hover(id);
}
const peekAt = (e: Event) => {
  const target = e.target as HTMLElement;
  if (!target.closest('#searchbox')) peek(target.closest<HTMLElement>('[data-note]')?.dataset.note ?? null);
};
document.addEventListener('pointerover', (e) => { if (!$('galaxy').contains(e.target as Node)) peekAt(e); else peek(null); });
document.addEventListener('focusin', (e) => { if ((e.target as HTMLElement).matches(':focus-visible')) peekAt(e); });

/** Сообщения поверх сцены: пустая база, ошибки файлов, нет 3D, что прочитала модель. */
let dismissed = '';
function notices(): void {
  const action = (text: string, run: () => void) => h('button', { type: 'button', on: { click: run } }, text);
  const known = errors.join('\n');
  const list: HTMLElement[] = [];
  if (!graph.nodes.length) {
    list.push(h('section', { class: 'blank' }, h('h2', {}, 'В базе пока нет заметок'),
      h('p', {}, 'Выберите папку, где лежат заметки в Markdown, или положите файлы в текущую и перечитайте её.'),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'primary', on: { click: () => void chooseBase(false) } }, 'Выбрать папку…'), action('Перечитать файлы', () => void reload()))));
  }
  if (flat && graph.nodes.length) list.push(h('p', { class: 'chip' }, icon('alert'), 'Видеокарта не дала запустить 3D, поэтому база показана списком.'));
  if (known && known !== dismissed) {
    list.push(h('p', { class: 'chip', role: 'alert' }, icon('alert'), `Не загрузилось файлов или связей: ${errors.length}`,
      action('Показать', () => void settings.open('base')), action('Скрыть', () => { dismissed = known; notices(); })));
  }
  if (!hits && read.size) {
    list.push(h('p', { class: 'chip' }, icon('eye'), `Модель смотрела: ${notesCount(read.size)}`, action('Погасить', () => { read.clear(); light(); })));
  }
  const update = updateNotice(notices);
  if (update) list.push(update);
  $('notices').replaceChildren(...list);
}

// --- База ---
function setBase(state: { graph: Graph; errors: string[] }): void {
  ({ graph, errors } = state);
  indexNotes(graph);
  for (const id of read) if (!graph.nodes.some((n) => n.id === id)) read.delete(id);
  galaxy?.setGraph(graph);
  clearSearch();
  light();
  if (openNote) void showNote(openNote);
}
const reload = async () => setBase(await brain.reload());
async function chooseBase(builtIn: boolean): Promise<void> {
  const state = await brain.chooseKnowledge(builtIn);
  if (state) setBase(state);
}

// --- Заметка ---
let noteRun = 0;
async function showNote(id: string | null, fly = true): Promise<void> {
  const run = ++noteRun;
  const note = id ? await brain.note(id) : null;
  if (run !== noteRun) return;
  const wasOpen = openNote;
  openNote = note?.id ?? null;
  if (note) renderNote(note);
  panels.setNote(Boolean(note));
  if (note && fly) galaxy?.focus(note.id);
  if (!note && fly && wasOpen) galaxy?.reset();
}
const closeNote = () => {
  const inside = $('note').contains(document.activeElement);
  void showNote(null).then(() => { if (inside) $('galaxy').querySelector<HTMLElement>('[tabindex="0"]')?.focus(); });
};
$('close-note').addEventListener('click', closeNote);

// --- Чат, поиск, настройки ---
const picker = new ModelPicker(() => void settings.open('models'));
const chat = new ChatPanel(picker, {
  read: onRead,
  asked: () => { read.clear(); clearSearch(); light(); },
  settings: () => void settings.open('models'),
});
const baseInfo = () => ({ notes: graph.nodes.length, categories: graph.categories.length, errors });
const settings = new SettingsDialog(picker, {
  base: baseInfo, reload, chooseBase, quality,
  speed: () => camera.speed,
  setSpeed: (speed) => { camera.setSpeed(speed); galaxy?.setCameraSpeed(speed); },
  setQuality: (q) => { localStorage.setItem('quality', q); mount(); },
});
brain.onRead(onRead);
initSearch({ hits: (ids) => { hits = ids; light(); }, open: (id) => void showNote(id).then(() => $('note-title').focus({ preventScroll: true })), peek });
label($('open-settings'), 'settings', 'Настройки', shortcut(','));
$('open-settings').addEventListener('click', () => void settings.open());

document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  const note = target.closest<HTMLElement>('[data-note]');
  if (note) return void showNote(note.dataset.note!);
  const link = target.closest('a');
  if (!link) return;
  e.preventDefault();
  if (link.href.startsWith('https:')) void brain.openLink(link.href);
});

document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open], :popover-open')) return;
  if (e.ctrlKey || e.metaKey) {
    const run = {
      KeyK: focusSearch,
      KeyJ: () => { panels.setChat(!panels.isChatOpen); (panels.isChatOpen ? $('input') : $('show-chat')).focus(); },
      Comma: () => void settings.open(),
    }[e.code];
    if (run) { e.preventDefault(); run(); }
  } else if (e.key === 'Escape' && !e.defaultPrevented) {
    if (chat.closeList()) return;
    if (openNote) closeNote();
  }
});

mount();
void initUpdates(notices);
await chat.start();
if (localStorage.getItem('welcomed') !== 'yes') await welcome(picker, baseInfo());
$('input').focus();
