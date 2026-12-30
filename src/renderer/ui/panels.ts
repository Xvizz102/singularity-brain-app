import type { Insets } from '../galaxy/types';
import { $, label, shortcut } from './dom';

const GAP = 12, DOCK = 66, MIN = 320, MAX = 680, SCENE = 340, TOP = 64;
const body = document.body;
const saved = (key: string, fallback: number) => Number(localStorage.getItem(key)) || fallback;

/** Боковые панели: ширина, сворачивание и то, сколько места остаётся сцене. */
export class Panels {
  private chatWidth = saved('chat-width', 400);
  private noteWidth = saved('note-width', 380);
  private chatOpen = localStorage.getItem('chat-open') !== 'no';
  private noteOpen = false;

  constructor(private onChange: (insets: Insets) => void) {
    label($('hide-chat'), 'hide', 'Свернуть чат', shortcut('J'));
    label($('show-chat'), 'chat', 'Открыть чат', shortcut('J'));
    $('show-chat').append('Чат');
    label($('close-note'), 'close', 'Закрыть заметку', 'Esc');
    $('hide-chat').addEventListener('click', () => { this.setChat(false); $('show-chat').focus(); });
    $('show-chat').addEventListener('click', () => { this.setChat(true); $('input').focus(); });
    this.grip($('chat'), -1, () => this.chatWidth, (w) => { this.chatWidth = w; localStorage.setItem('chat-width', String(w)); });
    this.grip($('note'), 1, () => this.noteWidth, (w) => { this.noteWidth = w; localStorage.setItem('note-width', String(w)); });
    addEventListener('resize', () => this.layout());
    this.layout();
  }

  /** В узком окне заметка встаёт на место чата, чтобы сцена осталась видна. */
  get narrow(): boolean { return innerWidth < 1120; }
  get isChatOpen(): boolean { return this.chatOpen; }

  setChat(open: boolean): void {
    this.chatOpen = open;
    localStorage.setItem('chat-open', open ? 'yes' : 'no');
    this.layout();
  }

  setNote(open: boolean): void {
    this.noteOpen = open;
    this.layout();
  }

  private layout(): void {
    const clamp = (w: number, free: number) => Math.round(Math.min(Math.max(Math.min(w, free), MIN), MAX));
    const both = this.noteOpen && this.chatOpen && !this.narrow;
    const chat = clamp(this.chatWidth, innerWidth - SCENE - GAP * 2 - (both ? MIN + GAP : 0));
    const note = this.narrow ? chat : clamp(this.noteWidth, innerWidth - SCENE - GAP * 2 - (this.chatOpen ? chat + GAP : 0));
    body.style.setProperty('--chat-w', `${chat}px`);
    body.style.setProperty('--note-w', `${note}px`);
    body.classList.toggle('narrow', this.narrow);
    const chatVisible = this.chatOpen && !(this.narrow && this.noteOpen);
    $('note').hidden = !this.noteOpen;
    $('chat').hidden = !chatVisible;
    $('show-chat').hidden = this.chatOpen || (this.narrow && this.noteOpen);
    $('chat').querySelector('.grip')!.setAttribute('aria-valuenow', String(chat));
    $('note').querySelector('.grip')!.setAttribute('aria-valuenow', String(note));
    const right = chatVisible || (this.narrow && this.noteOpen) ? chat + GAP : 0;
    const left = this.noteOpen && !this.narrow ? note + GAP : 0;
    body.style.setProperty('--left', `${left}px`);
    body.style.setProperty('--right', `${right}px`);
    this.onChange({ left, right, top: TOP, bottom: DOCK });
  }

  private grip(panel: HTMLElement, sign: 1 | -1, get: () => number, set: (w: number) => void): void {
    const grip = panel.querySelector<HTMLElement>('.grip')!;
    grip.setAttribute('aria-valuemin', String(MIN));
    grip.setAttribute('aria-valuemax', String(MAX));
    const apply = (w: number) => { set(Math.min(Math.max(w, MIN), MAX)); this.layout(); };
    grip.addEventListener('pointerdown', (e) => {
      // В узком окне заметка занимает место чата, и край у неё слева: тянем ширину чата.
      const flip = this.narrow ? -1 : sign, start = panel.offsetWidth, x = e.clientX;
      const put = this.narrow ? (w: number) => { this.chatWidth = Math.min(Math.max(w, MIN), MAX); this.layout(); } : apply;
      grip.setPointerCapture(e.pointerId);
      const move = (m: PointerEvent) => put(start + (m.clientX - x) * flip);
      grip.addEventListener('pointermove', move);
      grip.addEventListener('lostpointercapture', () => grip.removeEventListener('pointermove', move), { once: true });
      e.preventDefault();
    });
    grip.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -24, ArrowRight: 24 }[e.key];
      if (!step) return;
      e.preventDefault();
      apply(get() + step * sign);
    });
  }
}
