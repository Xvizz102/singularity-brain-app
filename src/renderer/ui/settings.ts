import type { Settings } from '../../preload';
import type { KeyedProvider, McpServerConfig, ProviderId } from '../../shared/types';
import { $, brain, h, icon, type IconName, label, notesCount } from './dom';
import { updateSection } from './updates';
import { explain, isKeyed, type ModelPicker, PROVIDERS, providerName } from './models';

export type Section = 'models' | 'mcp' | 'scripts' | 'base' | 'view' | 'updates';
const SECTIONS: { id: Section; title: string; icon: IconName }[] = [
  { id: 'models', title: 'Модели и ключи', icon: 'key' },
  { id: 'mcp', title: 'MCP-серверы', icon: 'plug' },
  { id: 'scripts', title: 'Скрипты', icon: 'code' },
  { id: 'base', title: 'База', icon: 'folder' },
  { id: 'view', title: 'Вид', icon: 'eye' },
  { id: 'updates', title: 'Обновления', icon: 'refresh' },
];
export const KEY_PAGES: Record<KeyedProvider, string> = {
  anthropic: 'https://platform.claude.com/settings/keys',
  openai: 'https://platform.openai.com/api-keys',
  gemini: 'https://aistudio.google.com/apikey',
  openrouter: 'https://openrouter.ai/settings/keys',
};

export interface BaseInfo { notes: number; categories: number; errors: string[] }
interface Hooks {
  base(): BaseInfo;
  reload(): Promise<void>;
  chooseBase(builtIn: boolean): Promise<void>;
  quality(): string;
  setQuality(q: string): void;
  speed(): number;
  setSpeed(speed: number): void;
}

let uid = 0;
/** Поле с видимой подписью и пояснением под ним. */
export function field(title: string, control: HTMLElement, hint?: string): HTMLElement {
  control.id ||= `f${++uid}`;
  const note = hint ? h('small', { id: `${control.id}-hint` }, hint) : null;
  if (note) control.setAttribute('aria-describedby', note.id);
  return h('div', { class: 'field' }, h('label', { htmlFor: control.id }, title), control, note);
}

export class SettingsDialog {
  private dialog = $<HTMLDialogElement>('settings');
  private pane = h('div', { class: 'pane', role: 'tabpanel', tabIndex: -1 });
  private section: Section = 'models';
  private tabs: HTMLButtonElement[];

  constructor(private picker: ModelPicker, private hooks: Hooks) {
    this.tabs = SECTIONS.map((s) => h('button', { type: 'button', role: 'tab', id: `tab-${s.id}`, on: { click: () => void this.show(s.id) } }, icon(s.icon), s.title));
    const nav = h('div', { class: 'nav', role: 'tablist', 'aria-orientation': 'vertical', 'aria-label': 'Разделы настроек' }, ...this.tabs);
    nav.addEventListener('keydown', (e) => {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const i = (SECTIONS.findIndex((s) => s.id === this.section) + step + SECTIONS.length) % SECTIONS.length;
      this.tabs[i].focus();
      void this.show(SECTIONS[i].id);
    });
    const close = h('button', { type: 'button', class: 'icon', on: { click: () => this.dialog.close() } });
    label(close, 'close', 'Закрыть настройки', 'Esc');
    this.dialog.append(h('div', { class: 'bar' }, h('h1', { id: 'settings-title' }, 'Настройки'), close), h('div', { class: 'split' }, nav, this.pane));
  }

  async open(section: Section = this.section): Promise<void> {
    await this.show(section);
    if (!this.dialog.open) this.dialog.showModal();
    this.tabs[SECTIONS.findIndex((s) => s.id === section)].focus();
  }

  private async show(section: Section): Promise<void> {
    this.section = section;
    SECTIONS.forEach((s, i) => { this.tabs[i].setAttribute('aria-selected', String(s.id === section)); this.tabs[i].tabIndex = s.id === section ? 0 : -1; });
    this.pane.setAttribute('aria-labelledby', `tab-${section}`);
    this.draw(await brain.settings());
    this.pane.scrollTop = 0;
  }

  private draw(s: Settings): void {
    const views: Record<Section, () => Node[]> = {
      models: () => this.models(s), mcp: () => this.mcp(s), scripts: () => this.scripts(s), base: () => this.base(s), view: () => this.view(), updates: () => [updateSection()],
    };
    this.pane.replaceChildren(...views[this.section]());
  }

  // --- Модели и ключи ---
  private models(s: Settings): Node[] {
    return [
      h('p', { class: 'lead' }, s.persistentKeys
        ? 'Ключи шифрует ваша операционная система. Они остаются на этом компьютере.'
        : 'Система не даёт зашифровать ключи, поэтому они сохранятся только до закрытия приложения.'),
      ...PROVIDERS.map((p) => (isKeyed(p.id) ? this.keyed(p.id, s.keys[p.id]) : this.local(p.id))),
    ];
  }

  private async check(provider: ProviderId, out: HTMLElement): Promise<void> {
    out.className = 'state';
    out.textContent = 'Проверяю…';
    const { models, error, kind } = await this.picker.load(provider, true);
    out.classList.add(error ? 'bad' : 'good');
    const t = explain(kind, provider, error ?? '');
    out.textContent = error ? `${kind === 'other' ? '' : `${t.title}. `}${t.text}` : provider === 'claude-code' ? 'Найден на этом компьютере' : `Работает, моделей: ${models.length}`;
  }

  private local(id: ProviderId): HTMLElement {
    const state = h('p', { class: 'state', role: 'status' });
    void this.check(id, state);
    return h('section', {}, h('h2', {}, providerName(id)),
      h('p', { class: 'soft' }, id === 'ollama' ? 'Модели на вашем компьютере, ключ не нужен.' : 'Приложение запускает установленный у вас Claude Code с вашим входом. Ключ не нужен.'),
      state, h('div', { class: 'row' }, h('button', { type: 'button', on: { click: () => void this.check(id, state) } }, 'Проверить снова')));
  }

  private keyed(id: KeyedProvider, has: boolean): HTMLElement {
    const name = id === 'anthropic' ? 'Claude по ключу API' : providerName(id);
    const input = h('input', { type: 'password', autocomplete: 'off', spellcheck: false });
    const state = h('p', { class: 'state', role: 'status' }, has ? 'Ключ сохранён' : '');
    if (has) state.classList.add('good');
    const section = h('section', {});
    const redraw = (saved: boolean) => { const next = this.keyed(id, saved); section.replaceWith(next); return next; };
    const form = h('form', { on: { submit: async (e: Event) => {
      e.preventDefault();
      if (!input.value.trim()) { state.className = 'state bad'; state.textContent = 'Вставьте ключ.'; input.focus(); return; }
      await brain.setKey(id, input.value);
      this.picker.forget(id);
      const next = redraw(true);
      await this.check(id, next.querySelector('.state')!);
    } } },
    field(has ? 'Новый ключ API' : 'Ключ API', input),
    h('button', { type: 'submit', class: has ? '' : 'primary' }, has ? 'Заменить ключ' : 'Сохранить ключ'));
    section.append(h('h2', {}, name), form, state, h('div', { class: 'row' },
      h('a', { href: KEY_PAGES[id] }, 'Где взять ключ'),
      has && h('button', { type: 'button', class: 'danger', on: { click: async () => { await brain.setKey(id, ''); this.picker.forget(id); redraw(false).querySelector('input')?.focus(); } } }, 'Удалить ключ')));
    return section;
  }

  // --- MCP ---
  private mcp(s: Settings): Node[] {
    const servers = s.mcpServers.map((server) => h('li', {},
      h('div', {}, h('b', {}, server.name), h('p', { class: `state ${server.error ? 'bad' : 'good'}` }, server.error ? `Не подключён: ${server.error}` : `Подключён, инструментов: ${server.tools}`)),
      h('button', { type: 'button', class: 'danger', on: { click: async () => this.draw(await brain.removeServer(server.name)) } }, 'Отключить')));
    const name = h('input', { required: true, autocomplete: 'off', spellcheck: false, pattern: '[a-z][a-z0-9_]{0,30}' });
    const target = h('input', { required: true, autocomplete: 'off', spellcheck: false });
    const args = h('textarea', { rows: 2, spellcheck: false }), secrets = h('textarea', { rows: 2, spellcheck: false });
    const type = h('select', {}, h('option', { value: 'stdio' }, 'Программа на компьютере'), h('option', { value: 'http' }, 'Адрес в сети'));
    const error = h('p', { class: 'state bad', role: 'alert' });
    const fields = h('div', { class: 'fields' });
    const layout = () => {
      const local = type.value === 'stdio';
      fields.replaceChildren(...(local
        ? [field('Команда', target, 'Например, npx'), field('Аргументы', args, 'По одному в строке. Хранятся открытым текстом: ключи и токены впишите в поле ниже.'), field('Переменные окружения', secrets, 'ИМЯ=значение, по одной в строке. Шифруются.')]
        : [field('Адрес', target, 'https, а для localhost можно http'), field('Заголовки', secrets, 'Имя=значение, по одному в строке. Шифруются.')]));
    };
    type.addEventListener('change', layout);
    layout();
    const lines = (t: HTMLTextAreaElement) => t.value.split('\n').map((l) => l.trim()).filter(Boolean);
    const submit = h('button', { type: 'submit', class: 'primary' }, 'Подключить сервер');
    const form = h('form', { on: { submit: async (e: Event) => {
      e.preventDefault();
      error.textContent = '';
      const odd = lines(secrets).find((l) => !l.includes('='));
      if (odd) { error.textContent = 'В каждой строке секретов нужен знак =, например TOKEN=abc.'; secrets.focus(); return; }
      const transport = type.value as McpServerConfig['transport'];
      const server: McpServerConfig = {
        name: name.value.trim(), transport, allowed: [],
        ...(transport === 'stdio' ? { command: target.value.trim(), args: lines(args) } : { url: target.value.trim() }),
      };
      submit.disabled = true;
      try {
        const next = await brain.addServer(server, Object.fromEntries(lines(secrets).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1)])));
        // Человек мог отказаться в системном окне: тогда введённое остаётся на месте.
        if (next.mcpServers.some((x) => x.name === server.name)) this.draw(next);
      } catch {
        error.textContent = transport === 'http' ? 'Не удалось подключить. Адрес должен начинаться с https, http годится только для localhost.' : 'Не удалось подключить. Проверьте имя и команду.';
      } finally { submit.disabled = false; }
    } } }, h('h2', {}, 'Новый сервер'), field('Имя', name, 'Латиница в нижнем регистре, цифры и _, например github'), field('Тип', type), fields, error, h('div', { class: 'row' }, submit));
    return [
      h('p', { class: 'lead' }, 'MCP-серверы дают моделям новые инструменты: GitHub, файлы, браузер. Перед каждым новым вызовом приложение спросит разрешение.'),
      ...(servers.length ? [h('ul', { class: 'servers' }, ...servers)] : []), form,
    ];
  }

  // --- Скрипты ---
  private scripts(s: Settings): Node[] {
    const box = h('ul', { class: 'servers' });
    void brain.scripts().then((all) => box.replaceChildren(...all.map((x) => h('li', {}, h('div', {}, h('b', {}, x.name), h('p', { class: 'soft' }, x.description))))));
    const toggle = h('input', { type: 'checkbox', checked: s.allowExternalScripts, id: 'external-scripts', 'aria-describedby': 'external-hint' });
    toggle.addEventListener('change', async () => this.draw(await brain.setExternalScripts(toggle.checked)));
    return [
      h('p', { class: 'lead' }, 'Скрипт заменяет модели десяток вызовов одним. Он работает в песочнице без доступа к компьютеру. Удачные скрипты модель сохраняет сюда.'),
      box,
      h('section', {}, h('h2', {}, 'Внешние агенты'),
        h('label', { class: 'check', htmlFor: 'external-scripts' }, toggle, 'Разрешить запускать скрипты'),
        h('p', { class: 'soft', id: 'external-hint' }, 'Для агентов, подключённых к базе по MCP, например Claude Code. Читать базу они могут и без этого.')),
    ];
  }

  // --- База ---
  private base(s: Settings): Node[] {
    const { notes, categories, errors } = this.hooks.base();
    const status = h('p', { class: 'state', role: 'status' });
    const run = async (job: () => Promise<void>, done: string) => {
      await job();
      await this.show('base');
      const out = this.pane.querySelector('.state')!;
      out.classList.add('good');
      out.textContent = done;
    };
    return [
      h('p', { class: 'lead' }, `Сейчас загружено: ${notesCount(notes)}, категорий: ${categories}.`),
      h('section', {}, h('h2', {}, 'Папка базы'), h('p', { class: 'path' }, s.knowledgeDir ?? 'Встроенная в приложение'),
        h('div', { class: 'row' },
          h('button', { type: 'button', on: { click: () => void run(() => this.hooks.chooseBase(false), '') } }, 'Выбрать папку…'),
          s.knowledgeDir && h('button', { type: 'button', on: { click: () => void run(() => this.hooks.chooseBase(true), 'Открыта встроенная база') } }, 'Вернуть встроенную'),
          h('button', { type: 'button', on: { click: () => void run(this.hooks.reload, 'База перечитана') } }, 'Перечитать файлы')), status),
      ...(errors.length ? [h('section', {}, h('h2', {}, `Не загрузилось: ${errors.length}`), h('ul', { class: 'errors' }, ...errors.map((e) => h('li', {}, e))))] : []),
    ];
  }

  // --- Вид ---
  private view(): Node[] {
    const select = h('select', {}, ...[['auto', 'Подбирать самой'], ['high', 'Высокое'], ['medium', 'Среднее'], ['lite', 'Экономное']].map(([value, text]) => h('option', { value, selected: value === this.hooks.quality() }, text)));
    select.addEventListener('change', () => this.hooks.setQuality(select.value));
    const speed = h('input', { type: 'range', min: '0.4', max: '2', step: '0.1', value: String(this.hooks.speed()) });
    const shown = h('output', {}, `${Math.round(this.hooks.speed() * 100)} %`);
    speed.addEventListener('input', () => { this.hooks.setSpeed(Number(speed.value)); shown.textContent = `${Math.round(Number(speed.value) * 100)} %`; });
    const speedField = field('Чувствительность камеры', speed, 'Скорость поворота, приближения и полёта.');
    shown.htmlFor.add(speed.id);
    speedField.querySelector('label')!.append(' ', shown);
    return [h('section', {}, h('h2', {}, 'Камера'), speedField), h('section', {}, h('h2', {}, 'Галактика'),
      field('Качество', select, 'Если компьютер шумит или картинка дёргается, поставьте экономное.'),
      h('p', { class: 'soft' }, 'Чтобы убрать анимацию, включите «Уменьшить движение» в настройках системы.'))];
  }
}
