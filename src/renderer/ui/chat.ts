import type { Chat, ChatEvent, ChatMessage, ErrorKind, ProviderId, ToolStep } from '../../shared/types';
import { renderMarkdown } from '../markdown';
import { $, brain, copyButton, h, icon, label, notesCount, plural } from './dom';
import { explain, type ModelPicker, modelLabel } from './models';
import { noteLink, noteRef } from './notes';

interface Live { text: string; steps: ToolStep[] }
interface Failure { kind: ErrorKind | undefined; message: string; provider: ProviderId; text: string }

const box = $('messages');
const input = $<HTMLTextAreaElement>('input');
const list = $('chat-list');

const EXAMPLES = ['Проверь форму входа: что сделать и чего избежать?', 'Дай чек-лист перед релизом', 'Какие отступы взять в карточке товара?'];

const VERBS: Record<string, [string, string]> = {
  search_knowledge: ['Ищу в базе', 'Поиск в базе'],
  get_note: ['Читаю заметку', 'Заметка'],
  list_categories: ['Смотрю категории', 'Список категорий'],
  get_checklist: ['Беру чек-лист', 'Чек-лист'],
  run_script: ['Выполняю скрипт', 'Скрипт'],
  list_scripts: ['Смотрю скрипты', 'Список скриптов'],
  save_script: ['Сохраняю скрипт', 'Сохранён скрипт'],
};

function stepText({ name, detail, state }: ToolStep): string {
  const verb = VERBS[name]?.[state === 'run' ? 0 : 1] ?? name;
  const what = name === 'get_note' ? noteRef(detail)?.title ?? detail : detail;
  return `${verb}${what ? `: ${what}` : ''}`;
}

function stepRow(step: ToolStep, fresh: boolean): HTMLElement {
  const notes = step.ids.flatMap((id) => noteRef(id) ?? []);
  const result = step.state === 'fail' ? ', не сработало' : step.name === 'search_knowledge' && step.state === 'ok' ? `, нашлось ${notes.length}` : '';
  return h('li', { class: `${step.state}${fresh ? ' fresh' : ''}` },
    step.state === 'run' ? h('span', { class: 'spin' }) : icon(step.state === 'ok' ? 'check' : 'cross'),
    h('div', {}, stepText(step), result && h('span', {}, result),
      step.name !== 'get_note' && notes.length > 0 && h('div', { class: 'links' }, ...notes.slice(0, 12).map((n) => noteLink(n)))));
}

/** Ход работы: пока ответ идёт, видна последняя строка, остальное по клику. */
function stepsBlock(steps: ToolStep[], live: boolean, open: boolean): HTMLDetailsElement {
  const read = new Set(steps.flatMap((s) => s.ids)).size;
  const failed = steps.filter((s) => s.state === 'fail').length;
  const running = steps.findLast((s) => s.state === 'run');
  const summary = live && running
    ? [h('span', { class: 'spin' }), stepText(running)]
    : [icon('eye'), [plural(steps.length, 'действие', 'действия', 'действий'), read && notesCount(read), failed && `не сработало: ${failed}`].filter(Boolean).join(', ')];
  return h('details', { class: 'steps', open }, h('summary', {}, ...summary), h('ol', {}, ...steps.map((s) => stepRow(s, live && s.state === 'run'))));
}

export class ChatPanel {
  private chat!: Chat;
  private live = new Map<string, Live>();
  private failures = new Map<string, Failure>();
  private asked = new Map<string, { provider: ProviderId; text: string }>();
  private liveNode: HTMLElement | null = null;
  private frame = 0;
  private stick = true;

  constructor(private picker: ModelPicker, private on: { read(ids: string[]): void; asked(): void; settings(): void }) {
    label($('new-chat'), 'plus', 'Новый чат');
    label($('send'), 'send', 'Отправить', 'Enter');
    label($('stop'), 'stop', 'Остановить ответ');
    $('to-end').append(icon('down'), 'К последнему');
    brain.onChat((e) => this.event(e));
    $('composer').addEventListener('submit', (e) => { e.preventDefault(); this.submit(); });
    input.addEventListener('input', () => this.grow());
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.submit(); }
    });
    $('stop').addEventListener('click', () => { void brain.stop(this.chat.id); input.focus(); });
    $('new-chat').addEventListener('click', () => { void this.open().then(() => input.focus()); });
    $('chat-list-toggle').addEventListener('click', () => void this.toggleList(list.hidden));
    $('to-end').addEventListener('click', () => { this.stick = true; this.scroll(); });
    box.addEventListener('scroll', () => {
      this.stick = box.scrollHeight - box.scrollTop - box.clientHeight < 48;
      $('to-end').hidden = this.stick;
    });
    // Панель меняет ширину, и текст переносится иначе: низ переписки остаётся внизу.
    new ResizeObserver(() => { if (this.stick) this.scroll(); }).observe(box);
  }

  async start(): Promise<void> { await this.open((await brain.chats())[0]?.id); }

  async open(id?: string): Promise<void> {
    this.chat = (id ? await brain.openChat(id) : null) ?? (await brain.newChat());
    this.stick = true;
    await this.toggleList(false);
    this.render();
  }

  private grow(): void {
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, innerHeight * 0.35)}px`;
  }

  private submit(): void {
    const text = input.value.trim();
    if (!text || this.live.has(this.chat.id)) return;
    if (!this.picker.model) { this.picker.open(); return; }
    input.value = '';
    this.grow();
    this.send(text);
  }

  private send(text: string): void {
    const { chat } = this, { provider, model } = this.picker;
    const last = chat.messages.at(-1);
    if (last?.role !== 'user' || last.content !== text) chat.messages.push({ role: 'user', content: text });
    if (chat.messages.length === 1) chat.title = text.replace(/\s+/g, ' ').slice(0, 60);
    this.failures.delete(chat.id);
    this.live.set(chat.id, { text: '', steps: [] });
    this.asked.set(chat.id, { provider, text });
    this.stick = true;
    this.on.asked();
    this.render();
    $('status').textContent = 'Ответ идёт';
    brain.send({ chatId: chat.id, text, provider, model }).catch((e: Error) => this.fail(chat.id, undefined, e.message));
  }

  private fail(chatId: string, kind: ErrorKind | undefined, message: string): void {
    const asked = this.asked.get(chatId)!;
    this.live.delete(chatId);
    this.failures.set(chatId, { kind, message, ...asked });
    if (chatId === this.chat.id) this.render();
  }

  private event(e: ChatEvent): void {
    if (e.type === 'read') return this.on.read(e.ids);
    const live = this.live.get(e.chatId), visible = e.chatId === this.chat.id;
    if (e.type === 'text' || e.type === 'tool') {
      if (!live) return;
      if (e.type === 'text') live.text += e.delta;
      else live.steps[e.index] = e.step;
      if (visible) this.updateLive();
      return;
    }
    this.live.delete(e.chatId);
    if (visible) {
      this.chat = e.chat;
      $('status').textContent = e.type === 'done' ? 'Ответ готов' : '';
    }
    if (e.type === 'error') this.fail(e.chatId, e.kind, e.message);
    else if (visible) this.render();
    if (!list.hidden) void this.toggleList(true);
  }

  // --- Переписка ---
  private message(m: ChatMessage): HTMLElement {
    if (m.role === 'user') return h('article', { class: 'user', 'aria-label': 'Вы' }, m.content);
    return h('article', { class: 'assistant', 'aria-label': 'Ответ' },
      !!m.steps?.length && stepsBlock(m.steps, false, false),
      h('div', { class: 'markdown' }, renderMarkdown(m.content)),
      h('footer', {}, copyButton('Копировать ответ', () => m.content), m.model && h('small', {}, modelLabel(m.model))));
  }

  private render(): void {
    const { messages } = this.chat, live = this.live.get(this.chat.id), failure = this.failures.get(this.chat.id);
    this.liveNode = null;
    const nodes: HTMLElement[] = messages.map((m) => this.message(m));
    // Появление только у того, что человек сейчас отправил, а не у всей истории.
    if (live && !live.text && !live.steps.length) nodes.at(-1)?.classList.add('new');
    if (live) nodes.push((this.liveNode = h('article', { class: 'assistant live', 'aria-label': 'Ответ идёт' })));
    if (failure) nodes.push(this.failure(failure));
    if (!nodes.length) nodes.push(this.empty());
    box.replaceChildren(...nodes);
    if (live) this.drawLive();
    $('send').hidden = Boolean(live);
    $('stop').hidden = !live;
    this.title();
    this.scroll();
  }

  /** Поток приходит чаще кадров, поэтому перерисовываем только идущий ответ и не чаще раза в кадр. */
  private updateLive(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => { this.drawLive(); if (this.stick) this.scroll(); });
  }

  private drawLive(): void {
    const live = this.live.get(this.chat.id);
    if (!live || !this.liveNode) return;
    const open = this.liveNode.querySelector('details')?.open ?? false;
    const waiting = !live.text && !live.steps.some((s) => s?.state === 'run');
    this.liveNode.replaceChildren(
      ...(live.steps.length ? [stepsBlock(live.steps.filter(Boolean), true, open)] : []),
      ...(live.text ? [h('div', { class: 'markdown' }, renderMarkdown(live.text))] : []),
      ...(waiting ? [h('p', { class: 'thinking' }, h('span', { class: 'spin' }), 'Думаю над ответом')] : []),
    );
  }

  private scroll(): void {
    box.scrollTop = box.scrollHeight;
    $('to-end').hidden = true;
  }

  private failure(f: Failure): HTMLElement {
    const t = explain(f.kind, f.provider, f.message);
    const retry = h('button', { type: 'button', on: { click: () => this.send(f.text) } }, 'Повторить');
    return h('div', { class: 'trouble', role: 'alert' }, h('b', {}, t.title), h('p', {}, t.text),
      h('div', { class: 'row' },
        t.action === 'settings' && h('button', { type: 'button', class: 'primary', on: { click: this.on.settings } }, 'Открыть ключи'),
        t.action === 'models' && h('button', { type: 'button', class: 'primary', on: { click: () => this.picker.open() } }, 'Выбрать модель'),
        retry));
  }

  private empty(): HTMLElement {
    return h('div', { class: 'empty' }, h('h2', {}, 'О чём спросить'),
      h('p', {}, 'Модель найдёт правила в базе, ответит по ним и покажет, какие заметки смотрела.'),
      ...EXAMPLES.map((text) => h('button', { type: 'button', on: { click: () => { input.value = text; this.grow(); input.focus(); } } }, text)));
  }

  // --- Список чатов ---
  private title(): void {
    const title = this.chat.messages.length ? this.chat.title : 'Новый чат';
    $('chat-list-toggle').replaceChildren(h('span', {}, title), icon('down'));
    $('chat-list-toggle').title = 'Все чаты';
  }

  private async toggleList(open: boolean): Promise<void> {
    if (open) {
      const chats = await brain.chats(), day = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short' }), time = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit' });
      const today = new Date().toDateString();
      const when = (at: number) => (new Date(at).toDateString() === today ? time : day).format(at);
      list.replaceChildren(...(chats.length ? chats : []).map((c) => {
        const remove = h('button', { type: 'button', class: 'icon', on: { click: () => void this.remove(c.id, c.title) } });
        label(remove, 'trash', `Удалить чат «${c.title}»`);
        return h('div', { class: 'item' },
          h('button', { type: 'button', 'aria-current': c.id === this.chat.id ? 'true' : undefined, on: { click: () => void this.open(c.id).then(() => input.focus()) } },
            h('span', {}, c.title), h('small', {}, this.live.has(c.id) ? 'отвечает' : when(c.updatedAt))),
          remove);
      }));
      if (!chats.length) list.append(h('p', { class: 'soft' }, 'Здесь появятся ваши чаты. Они хранятся только на этом компьютере.'));
    }
    list.hidden = !open;
    $('chat-list-toggle').setAttribute('aria-expanded', String(open));
    $('chat').classList.toggle('listing', open);
  }

  private async remove(id: string, title: string): Promise<void> {
    if (!confirm(`Удалить чат «${title}»? Вернуть его не получится.`)) return;
    await brain.deleteChat(id);
    this.live.delete(id);
    this.failures.delete(id);
    if (id === this.chat.id) { await this.open((await brain.chats())[0]?.id); }
    await this.toggleList(true);
  }

  closeList(): boolean {
    if (list.hidden) return false;
    void this.toggleList(false);
    $('chat-list-toggle').focus();
    return true;
  }
}
