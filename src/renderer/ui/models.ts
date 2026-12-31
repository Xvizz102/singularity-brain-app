import type { AgentInfo, Effort, ModelRef, Project } from '../../shared/agents';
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

/**
 * Модель проекта: для координатора и для новых тредов. Координатор уже создан, поэтому одной настройки проекта мало,
 * его агенту модель меняется отдельно.
 */
export async function setProjectModel(project: Project, models: Partial<Project['defaults']>): Promise<{ project: Project; coordinator?: AgentInfo }> {
  const saved = await brain.updateProject({ id: project.id, patch: { defaults: { ...project.defaults, ...models } } });
  const lead = models.coordinator && (await brain.agents(project.id)).find((a) => a.role === 'coordinator');
  return { project: saved, ...(lead && { coordinator: await brain.setModel({ agentId: lead.id, model: models.coordinator! }) }) };
}

type Loaded = Awaited<ReturnType<typeof brain.models>>;

export const EFFORTS: { id: Effort | ''; title: string }[] = [
  { id: '', title: 'Обычное' }, { id: 'low', title: 'Низкое' }, { id: 'medium', title: 'Среднее' }, { id: 'high', title: 'Высокое' },
];
/** Подпись модели: провайдер, название и усилие, если его меняли. */
export function modelText(ref: ModelRef): Node[] {
  const effort = EFFORTS.find((e) => e.id && e.id === ref.effort)?.title.toLowerCase();
  return [h('b', {}, providerName(ref.provider)), document.createTextNode(`${ref.provider === 'claude-code' && ref.model === 'default' ? '' : ` ${ref.model ? modelName(ref.provider, ref.model) : 'выберите модель'}`}${effort ? `, усилие ${effort}` : ''}`)];
}
export const shortModel = (ref: ModelRef): string => (ref.provider === 'claude-code' && ref.model === 'default' ? 'Claude Code' : modelName(ref.provider, ref.model) || 'модель не выбрана');

/** Окно выбора провайдера, модели и усилия. Одно на всё приложение: открывается у той кнопки, которая его позвала. */
export class ModelPicker {
  private shown: ProviderId = 'claude-code';
  private cache = new Map<ProviderId, Loaded>();
  private box = $('model-picker');
  private current: ModelRef;
  private pick: (ref: ModelRef) => void = () => {};
  private back: HTMLElement | null = null;

  constructor(private openSettings: () => void) {
    this.current = this.preferred;
    this.box.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const column = (e.target as HTMLElement).closest('.providers, .models');
      const list = [...(column?.querySelectorAll<HTMLElement>('input, button') ?? [])], i = list.indexOf(e.target as HTMLElement);
      const next = list[i + (e.key === 'ArrowDown' ? 1 : -1)];
      if (i < 0) return;
      e.preventDefault();
      next?.focus();
    });
  }

  /** Модель для новых проектов: последняя, которую человек выбрал сам. */
  get preferred(): ModelRef {
    const provider = (PROVIDERS.find((p) => p.id === localStorage.getItem('provider')) ?? PROVIDERS[0]).id;
    return { provider, model: localStorage.getItem(`model:${provider}`) ?? (provider === 'claude-code' ? 'default' : '') };
  }
  remember(ref: ModelRef): void {
    localStorage.setItem('provider', ref.provider);
    if (ref.model) localStorage.setItem(`model:${ref.provider}`, ref.model);
  }

  /** В модальном окне поповер должен лежать внутри него, иначе он недоступен. */
  open(anchor: HTMLElement, current: ModelRef, pick: (ref: ModelRef) => void, back: HTMLElement = anchor): void {
    this.current = { ...current };
    this.pick = pick;
    this.back = back;
    (anchor.closest('dialog') ?? document.body).append(this.box);
    const at = anchor.getBoundingClientRect(), width = Math.min(520, innerWidth - 32), height = Math.min(440, innerHeight * 0.66);
    this.box.style.left = `${Math.min(Math.max(at.left, 16), innerWidth - width - 16)}px`;
    this.box.style.top = `${at.top > height + 16 ? at.top - height - 8 : Math.max(16, Math.min(at.bottom + 8, innerHeight - height - 16))}px`;
    this.show(current.provider);
    this.box.showPopover();
    this.box.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
  }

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

  private choose(ref: ModelRef, close: boolean): void {
    this.current = ref;
    this.pick(ref);
    if (!close) return;
    this.box.hidePopover();
    this.back?.focus();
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
    const rows = h('div', { class: 'rows' });
    const pick = (model: string) => this.choose({ provider, model, ...(this.current.effort && { effort: this.current.effort }) }, true);
    const row = (model: string, text: string) => h('button', { type: 'button', 'aria-pressed': String(provider === this.current.provider && model === this.current.model), on: { click: () => pick(model) } }, h('span', {}, text), icon('check'));
    const filter = h('input', { type: 'text', placeholder: 'Например, opus', autocomplete: 'off', spellcheck: false, id: 'model-filter' });
    const efforts = h('div', { class: 'segments', role: 'group', 'aria-label': 'Усилие' });
    const drawEfforts = () => efforts.replaceChildren(...EFFORTS.map((e) => h('button', {
      type: 'button', 'aria-pressed': String((this.current.effort ?? '') === e.id), on: { click: () => {
        const { effort: _old, ...ref } = this.current;
        this.choose(e.id ? { ...ref, effort: e.id } : ref, false);
        drawEfforts();
        efforts.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
      } },
    }, e.title)));
    drawEfforts();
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
    pane.replaceChildren(h('label', { htmlFor: 'model-filter' }, 'Найти или вписать модель'), filter, rows,
      ...(provider === this.current.provider ? [h('div', { class: 'effort' }, h('span', {}, 'Усилие'), efforts)] : []));
    rows.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
  }
}
