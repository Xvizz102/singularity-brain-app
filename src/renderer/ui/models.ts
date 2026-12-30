import type { ErrorKind, KeyedProvider, ProviderId } from '../../shared/types';
import { $, brain, h, icon } from './dom';

export const PROVIDERS: { id: ProviderId; name: string; hint: string }[] = [
  { id: 'claude-code', name: 'Claude Code', hint: 'Ваш вход в Claude, без ключа' },
  { id: 'anthropic', name: 'Claude', hint: 'Ключ API Anthropic' },
  { id: 'openai', name: 'OpenAI', hint: 'Ключ API' },
  { id: 'gemini', name: 'Gemini', hint: 'Ключ API' },
  { id: 'openrouter', name: 'OpenRouter', hint: 'Ключ API, сотни моделей' },
  { id: 'ollama', name: 'Ollama', hint: 'На этом компьютере, без ключа' },
];
export const providerName = (id: string): string => PROVIDERS.find((p) => p.id === id)?.name ?? id;
export const isKeyed = (id: ProviderId): id is KeyedProvider => id !== 'claude-code' && id !== 'ollama';

const ALIASES: Record<string, string> = { default: 'По умолчанию', fable: 'Fable', opus: 'Opus', sonnet: 'Sonnet', haiku: 'Haiku' };
export const modelName = (provider: string, model: string): string => (provider === 'claude-code' ? ALIASES[model] ?? model : model);
/** «anthropic/claude-x» из истории в подпись под ответом. */
export function modelLabel(stored: string): string {
  const at = stored.indexOf('/'), provider = stored.slice(0, at);
  return `${providerName(provider)}, ${modelName(provider, stored.slice(at + 1))}`;
}

export interface Trouble { title: string; text: string; action?: 'settings' | 'retry' | 'models' }
/** Что случилось и что сделать: одинаково в чате, в выборе модели и при первом запуске. */
export function explain(kind: ErrorKind | undefined, provider: ProviderId, message: string): Trouble {
  const name = providerName(provider);
  switch (kind) {
    case 'no-key': return { title: `Нет ключа ${name}`, text: 'Добавьте ключ API, чтобы пользоваться этими моделями.', action: 'settings' };
    case 'bad-key': return { title: `${name} не принимает ключ`, text: 'Ключ отозван, введён с ошибкой или не даёт доступа к этой модели. Замените его в настройках.', action: 'settings' };
    case 'no-claude': return { title: 'Claude Code не найден', text: 'Установите Claude Code, выполните в терминале команду claude и войдите. Потом проверьте снова.', action: 'retry' };
    case 'claude-login': return { title: 'Claude Code просит войти', text: 'Откройте терминал, выполните команду claude и войдите. Потом повторите запрос.', action: 'retry' };
    case 'no-ollama': return { title: 'Ollama не отвечает', text: 'Запустите Ollama на этом компьютере и проверьте снова.', action: 'retry' };
    case 'limit': return { title: `Лимит ${name} исчерпан`, text: 'Подождите или выберите другую модель.', action: 'models' };
    case 'network': return { title: 'Нет связи', text: `Не удалось подключиться к ${name}. Проверьте интернет и повторите.`, action: 'retry' };
    default: return { title: 'Не получилось ответить', text: message || 'Повторите запрос или выберите другую модель.', action: 'retry' };
  }
}

type Loaded = Awaited<ReturnType<typeof brain.models>>;

/** Выбор провайдера и модели: кнопка под полем ввода и окно над ней. */
export class ModelPicker {
  provider: ProviderId;
  private shown: ProviderId;
  private cache = new Map<ProviderId, Loaded>();
  private box = $('model-picker');
  private button = $('model-button');

  constructor(private openSettings: () => void) {
    const stored = localStorage.getItem('provider') as ProviderId | null;
    this.provider = PROVIDERS.some((p) => p.id === stored) ? stored! : 'claude-code';
    this.shown = this.provider;
    this.box.addEventListener('beforetoggle', (e) => {
      if ((e as ToggleEvent).newState !== 'open') return;
      const at = this.button.getBoundingClientRect();
      this.box.style.right = `${Math.max(innerWidth - at.left - 520, 16)}px`;
      this.box.style.bottom = `${innerHeight - at.top + 8}px`;
      this.show(this.provider);
    });
    this.box.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const column = (e.target as HTMLElement).closest('.providers, .models');
      const list = [...(column?.querySelectorAll<HTMLElement>('input, button') ?? [])], i = list.indexOf(e.target as HTMLElement);
      const next = list[i + (e.key === 'ArrowDown' ? 1 : -1)];
      if (i < 0) return;
      e.preventDefault();
      next?.focus();
    });
    this.label();
  }

  get model(): string {
    return localStorage.getItem(`model:${this.provider}`) ?? (this.provider === 'claude-code' ? 'default' : '');
  }

  choose(provider: ProviderId, model: string): void {
    this.provider = provider;
    localStorage.setItem('provider', provider);
    if (model) localStorage.setItem(`model:${provider}`, model);
    this.label();
  }

  open(): void { this.box.showPopover(); }

  async load(provider: ProviderId, fresh = false): Promise<Loaded> {
    if (fresh) this.cache.delete(provider);
    const known = this.cache.get(provider);
    if (known) return known;
    const loaded = await brain.models(provider);
    if (!loaded.error) this.cache.set(provider, loaded);
    return loaded;
  }
  /** Ключ сменился: старый список мог быть от другого аккаунта. */
  forget(provider: ProviderId): void { this.cache.delete(provider); }

  private label(): void {
    const model = this.model;
    this.button.replaceChildren(h('span', {}, h('b', {}, providerName(this.provider)), ' ', model ? modelName(this.provider, model) : 'выберите модель'), icon('down'));
    this.button.title = 'Сменить модель';
  }

  private show(provider: ProviderId, fresh = false): void {
    this.shown = provider;
    const pane = h('div', { class: 'models' }, h('p', { class: 'soft', role: 'status' }, 'Загружаю модели…'));
    this.box.replaceChildren(
      h('div', { class: 'providers' }, ...PROVIDERS.map((p) => h('button', {
        type: 'button', 'aria-pressed': String(p.id === provider), on: { click: () => { this.show(p.id); this.box.querySelector<HTMLElement>('[aria-pressed=true]')?.focus(); } },
      }, h('b', {}, p.name), h('small', {}, p.hint)))),
      pane,
    );
    void this.load(provider, fresh).then((loaded) => {
      if (this.shown !== provider || !pane.isConnected) return;
      if (loaded.error) return this.trouble(pane, provider, loaded);
      this.list(pane, provider, loaded.models);
    });
  }

  private trouble(pane: HTMLElement, provider: ProviderId, { error, kind }: Loaded): void {
    const t = explain(kind, provider, error ?? '');
    pane.replaceChildren(h('div', { class: 'trouble' }, h('b', {}, kind && kind !== 'other' ? t.title : 'Список моделей не загрузился'), h('p', {}, t.text),
      t.action === 'settings'
        ? h('button', { type: 'button', class: 'primary', on: { click: () => { this.box.hidePopover(); this.openSettings(); } } }, 'Добавить ключ')
        : h('button', { type: 'button', on: { click: () => this.show(provider, true) } }, 'Проверить снова')));
  }

  private list(pane: HTMLElement, provider: ProviderId, models: string[]): void {
    const current = localStorage.getItem(`model:${provider}`) ?? (provider === 'claude-code' ? 'default' : '');
    const rows = h('div', { class: 'rows' });
    const pick = (model: string) => { this.choose(provider, model); this.box.hidePopover(); $('input').focus(); };
    const row = (model: string, text: string) => h('button', { type: 'button', 'aria-pressed': String(provider === this.provider && model === current), on: { click: () => pick(model) } }, h('span', {}, text), icon('check'));
    const filter = h('input', { type: 'text', placeholder: 'Например, opus', autocomplete: 'off', spellcheck: false, id: 'model-filter' });
    const draw = () => {
      const q = filter.value.trim(), found = models.filter((m) => `${m} ${modelName(provider, m)}`.toLowerCase().includes(q.toLowerCase()));
      rows.replaceChildren(...found.map((m) => row(m, modelName(provider, m))));
      // Новую модель можно назвать вручную, если провайдер ещё не отдаёт её в списке.
      if (q && !models.includes(q)) rows.append(row(q, `Взять модель «${q}»`));
      if (!q && !models.length) rows.append(h('p', { class: 'soft' }, provider === 'ollama' ? 'Моделей пока нет. Скачайте любую командой ollama pull.' : 'Список пуст. Введите название модели выше.'));
    };
    filter.addEventListener('input', draw);
    filter.addEventListener('keydown', (e) => { if (e.key === 'Enter') rows.querySelector('button')?.click(); });
    draw();
    pane.replaceChildren(h('label', { htmlFor: 'model-filter' }, 'Найти или вписать модель'), filter, rows);
    rows.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
  }
}
