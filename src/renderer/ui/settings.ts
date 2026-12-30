import type { Settings } from '../../preload';
import type { KeyedProvider, McpServerConfig, ProviderId } from '../../shared/types';
import type { Look } from '../galaxy/types';
import { CENTERS, SHAPES } from '../galaxy/variants';
import { $, brain, h, icon, type IconName, label, notesCount } from './dom';
import { updateSection } from './updates';
import { explain, isKeyed, type ModelPicker, PROVIDERS, providerName } from './models';

export type Section = 'models' | 'mcp' | 'scripts' | 'base' | 'view' | 'updates';
const SECTIONS: { id: Section; title: string; icon: IconName }[] = [
  { id: 'models', title: 'Модели и ключи', icon: 'key' },
  { id: 'mcp', title: 'MCP-серверы', icon: 'plug' },
  { id: 'scripts', title: 'Скрипты', icon: 'code' },
  { id: 'base', title: 'База', icon: 'folder' },
  { id: 'view', title: 'Галактика', icon: 'orbit' },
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
  look(): Look;
  setLook(look: Partial<Look>): void;
  ships(): boolean;
  setShips(on: boolean): void;
  /** Какой раздел открыт. null: окно закрыто. */
  preview(section: Section | null): void;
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
    this.dialog.addEventListener('close', () => hooks.preview(null));
    this.dialog.append(h('div', { class: 'bar' }, h('h1', { id: 'settings-title' }, 'Настройки'), close), h('div', { class: 'split' }, nav, this.pane));
  }

  async open(section: Section = this.section): Promise<void> {
    await this.show(section);
    if (!this.dialog.open) this.dialog.showModal();
    this.tabs[SECTIONS.findIndex((s) => s.id === section)].focus();
  }

  private async show(section: Section): Promise<void> {
    this.section = section;
    this.hooks.preview(section);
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
    const look = this.hooks.look();
    const choice = <K extends keyof Look>(key: K, title: string, list: readonly { id: Look[K]; title: string }[]) => h('fieldset', { class: 'looks' }, h('legend', {}, title),
      ...list.map((x) => h('label', {}, h('input', { type: 'radio', name: key, value: x.id, checked: look[key] === x.id, on: { change: () => this.hooks.setLook({ [key]: x.id } as Partial<Look>) } }), glyph(x.id), h('span', {}, x.title))));
    const ships = h('input', { type: 'checkbox', checked: this.hooks.ships(), on: { change: () => this.hooks.setShips(ships.checked) } });
    return [
      h('p', { class: 'lead' }, 'Галактика за окном меняется сразу.'),
      h('section', {}, choice('shape', 'Форма', SHAPES), choice('center', 'Центр', CENTERS)),
      h('section', {}, h('h2', {}, 'Агенты'), h('label', { class: 'check' }, ships, 'Показывать работающих агентов кораблями'),
        h('p', { class: 'soft' }, 'Корабль летит к заметкам, которые читает агент. Субагент отделяется от того, кто его создал.')),
      h('section', {}, h('h2', {}, 'Движение и качество'), speedField, field('Качество', select, 'Если компьютер шумит или картинка дёргается, поставьте экономное.'),
        h('p', { class: 'soft' }, 'Чтобы убрать анимацию, включите «Уменьшить движение» в настройках системы.')),
    ];
  }
}

/** Схематичный значок формы или центра: по названию «магнетар» выбирать трудно. */
const GLYPHS: Record<string, string> = {
  spiral: 'M16 16c3-3 7 0 5 4s-9 3-10-2 4-10 10-9 9 7 7 12M16 16c-3 3-7 0-5-4s9-3 10 2-4 10-10 9-9-7-7-12',
  barred: 'M10 20 22 12M22 12c4 2 5 8 0 12M10 20c-4-2-5-8 0-12',
  elliptical: 'M4 16a12 7 0 1 0 24 0 12 7 0 1 0-24 0M10 16a6 3 0 1 0 12 0 6 3 0 1 0-12 0',
  ring: 'M4 16a12 9 0 1 0 24 0 12 9 0 1 0-24 0M14 16a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  irregular: 'M7 11h.1M12 8h.1M11 14h.1M17 12h.1M15 18h.1M21 17h.1M22 10h.1M9 20h.1M19 23h.1M25 20h.1',
  clusters: 'M8 9h.1M10 12h.1M7 13h.1M22 8h.1M24 11h.1M21 12h.1M14 22h.1M17 24h.1M18 20h.1M16 16h.1',
  hole: 'M3 16c5-5 21-5 26 0-5 5-21 5-26 0M11 16a5 5 0 1 0 10 0 5 5 0 1 0-10 0',
  quasar: 'M16 3v26M5 18c5-4 17-4 22 0-5 4-17 4-22 0',
  pulsar: 'M13 16a3 3 0 1 0 6 0 3 3 0 1 0-6 0M18 13l7-9M14 19l-7 9',
  magnetar: 'M13 16a3 3 0 1 0 6 0 3 3 0 1 0-6 0M16 13c-1-9-12-8-12 3s11 12 12 3M16 13c1-9 12-8 12 3s-11 12-12 3',
  white: 'M12 16a4 4 0 1 0 8 0 4 4 0 1 0-8 0M16 4v5M16 23v5M4 16h5M23 16h5M7.5 7.5l3.5 3.5M21 21l3.5 3.5M24.5 7.5 21 11M11 21l-3.5 3.5',
  giant: 'M5 16a11 11 0 1 0 22 0 11 11 0 1 0-22 0M10 13c3-3 9 3 12 0M10 19c3-3 9 3 12 0',
};
function glyph(id: string): SVGSVGElement {
  const svg = icon('orbit');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.querySelector('path')!.setAttribute('d', GLYPHS[id] ?? '');
  return svg;
}
