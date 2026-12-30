import type { Insets } from '../galaxy/types';
import { $, label, shortcut } from './dom';

const GAP = 12, DOCK = 66, MIN = 320, MAX = 680, SCENE = 360, TOP = 64;
const RAIL = 60, SIDE_MIN = 220, SIDE_MAX = 420;
const body = document.body;
const saved = (key: string, fallback: number) => Number(localStorage.getItem(key)) || fallback;
const clamp = (w: number, min: number, max: number) => Math.round(Math.min(Math.max(w, min), Math.max(min, max)));

/**
 * Панели вокруг сцены: слева проекты, справа чат, заметка рядом с тем, для чего хватает места.
 * В узком окне список проектов сжимается до полосы значков, а раскрытый ложится поверх.
 */
export class Panels {
  private chatWidth = saved('chat-width', 400);
  private noteWidth = saved('note-width', 380);
  private sideWidth = saved('side-width', 280);
  private sideWanted = localStorage.getItem('side-open') !== 'no';
  /** В узком окне список раскрывают на минуту: выбор широкого окна это не меняет. */
  private sideOver = false;
  private chatOpen = localStorage.getItem('chat-open') !== 'no';
  private noteOpen = false;
  private working = false;

  constructor(private onChange: (insets: Insets) => void) {
    label($('show-chat'), 'chat', 'Открыть чат', shortcut('J'));
    $('show-chat').append('Чат');
    label($('close-note'), 'close', 'Закрыть заметку', 'Esc');
    // Шапка чата перерисовывается, поэтому кнопку ловим на панели.
    $('chat').addEventListener('click', (e) => {
      if (!(e.target as HTMLElement).closest('[data-hide-chat]')) return;
      this.setChat(false);
      $('show-chat').focus();
    });
    $('show-chat').addEventListener('click', () => { this.setChat(true); $('input').focus(); });
    $('toggle-side').addEventListener('click', () => this.toggleSide());
    this.grip($('side'), 1, SIDE_MIN, SIDE_MAX, (w) => { this.sideWidth = w; localStorage.setItem('side-width', String(w)); });
    this.grip($('chat'), -1, MIN, MAX, (w) => { this.chatWidth = w; localStorage.setItem('chat-width', String(w)); });
    this.grip($('note'), 1, MIN, MAX, (w) => {
      if (this.noteAtChat) { this.chatWidth = w; localStorage.setItem('chat-width', String(w)); }
      else { this.noteWidth = w; localStorage.setItem('note-width', String(w)); }
    });
    document.addEventListener('pointerdown', (e) => {
      if (this.sideOver && !$('side').contains(e.target as Node)) this.closeOver();
    });
    addEventListener('resize', () => { this.sideOver = false; this.layout(); });
    this.layout();
  }

  get narrow(): boolean { return innerWidth < 1120; }
  get isChatOpen(): boolean { return this.chatOpen; }
  get isSideOpen(): boolean { return this.narrow ? this.sideOver : this.sideWanted; }

  setChat(open: boolean): void {
    this.chatOpen = open;
    localStorage.setItem('chat-open', open ? 'yes' : 'no');
    this.layout();
  }
  toggleSide(): void {
    if (this.narrow) this.sideOver = !this.sideOver;
    else { this.sideWanted = !this.sideWanted; localStorage.setItem('side-open', this.sideWanted ? 'yes' : 'no'); }
    this.layout();
    $('toggle-side').focus();
  }
  /** Убрать список, раскрытый поверх узкого окна. */
  closeOver(): boolean {
    if (!this.sideOver) return false;
    this.sideOver = false;
    this.layout();
    return true;
  }
  setNote(open: boolean): void { this.noteOpen = open; this.layout(); }
  /** Рабочая область занимает середину, и заметке остаётся место чата. */
  setWork(open: boolean): void { this.working = open; this.layout(); }

  private get sideTaken(): number { return (this.narrow || !this.sideWanted ? RAIL : this.sideWidth) + GAP; }
  /** Заметка встаёт на место чата, если рядом с ним для неё нет места. */
  private get noteAtChat(): boolean {
    return this.working || this.narrow || (this.chatOpen && innerWidth - this.sideTaken - SCENE - GAP * 3 < MIN * 2);
  }

  private layout(): void {
    const side = this.sideTaken, free = innerWidth - side - SCENE - GAP * 2;
    const instead = this.noteOpen && this.noteAtChat, both = this.noteOpen && this.chatOpen && !instead;
    const chat = clamp(this.chatWidth, MIN, Math.min(MAX, free - (both ? MIN + GAP : 0)));
    const note = instead ? chat : clamp(this.noteWidth, MIN, Math.min(MAX, free - (this.chatOpen ? chat + GAP : 0)));
    const chatVisible = this.chatOpen && !instead;
    const left = side + (this.noteOpen && !instead ? note + GAP : 0), right = chatVisible || instead ? chat + GAP : 0;
    const size = { side: this.isSideOpen ? this.sideWidth : RAIL, chat, note, left, right, 'side-taken': side };
    for (const [name, value] of Object.entries(size)) body.style.setProperty(`--${name}`, `${value}px`);
    body.classList.toggle('narrow', this.narrow);
    body.classList.toggle('rail', !this.isSideOpen);
    body.classList.toggle('over', this.sideOver);
    body.classList.toggle('note-right', instead);
    label($('toggle-side'), 'side', this.isSideOpen ? 'Свернуть список проектов' : 'Раскрыть список проектов', shortcut('B'));
    $('toggle-side').setAttribute('aria-expanded', String(this.isSideOpen));
    $('note').hidden = !this.noteOpen;
    $('chat').hidden = !chatVisible;
    $('show-chat').hidden = this.chatOpen || instead;
    for (const [id, now, min, max] of [['side', this.sideWidth, SIDE_MIN, SIDE_MAX], ['chat', chat, MIN, MAX], ['note', note, MIN, MAX]] as const) {
      const grip = $(id).querySelector('.grip')!;
      grip.setAttribute('aria-valuenow', String(now));
      grip.setAttribute('aria-valuemin', String(min));
      grip.setAttribute('aria-valuemax', String(max));
    }
    this.onChange({ left, right, top: TOP, bottom: DOCK });
  }

  /** sign: в какую сторону панель растёт. Заметка на месте чата растёт влево, как он. */
  private grip(panel: HTMLElement, sign: 1 | -1, min: number, max: number, set: (w: number) => void): void {
    const grip = panel.querySelector<HTMLElement>('.grip')!;
    const way = () => (panel.id === 'note' && this.noteAtChat ? -1 : sign);
    const put = (w: number) => { set(clamp(w, min, max)); this.layout(); };
    grip.addEventListener('pointerdown', (e) => {
      const start = panel.offsetWidth, x = e.clientX, k = way();
      grip.setPointerCapture(e.pointerId);
      const move = (m: PointerEvent) => put(start + (m.clientX - x) * k);
      grip.addEventListener('pointermove', move);
      grip.addEventListener('lostpointercapture', () => grip.removeEventListener('pointermove', move), { once: true });
      e.preventDefault();
    });
    grip.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -24, ArrowRight: 24 }[e.key];
      if (!step) return;
      e.preventDefault();
      put(panel.offsetWidth + step * way());
    });
  }
}
