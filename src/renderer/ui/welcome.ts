import type { KeyedProvider, ProviderId } from '../../shared/types';
import { $, brain, h, skillsCount } from './dom';
import { explain, type ModelPicker, PROVIDERS, isKeyed } from './models';
import { type BaseInfo, field, KEY_PAGES } from './settings';

type Way = 'claude-code' | 'key' | 'ollama';

/** Первый запуск: что это, чем отвечать и с чего начать. */
export async function welcome(picker: ModelPicker, base: BaseInfo): Promise<boolean> {
  const dialog = $<HTMLDialogElement>('welcome');
  const settings = await brain.settings();
  let way: Way = 'claude-code';

  const states = { 'claude-code': h('small', {}, 'Проверяю…'), ollama: h('small', {}, 'Проверяю…'), key: h('small', {}, 'Claude, OpenAI, Gemini или OpenRouter') };
  const again = h('button', { type: 'button', class: 'link', hidden: true, on: { click: () => void probe() } }, 'Проверить снова');
  const radios: HTMLInputElement[] = [];
  const option = (value: Way, title: string) => {
    const radio = h('input', { type: 'radio', name: 'way', value, checked: value === way, on: { change: () => select(value) } });
    radios.push(radio);
    return h('label', { class: 'way' }, radio, h('span', {}, h('b', {}, title), states[value]));
  };

  const provider = h('select', {}, ...PROVIDERS.filter((p) => isKeyed(p.id)).map((p) => h('option', { value: p.id }, p.id === 'anthropic' ? 'Claude (Anthropic)' : p.name)));
  const key = h('input', { type: 'password', autocomplete: 'off', spellcheck: false });
  const where = h('a', { href: KEY_PAGES.anthropic }, 'Где взять ключ');
  provider.addEventListener('change', () => { where.href = KEY_PAGES[provider.value as KeyedProvider]; });
  const keyBox = h('div', { class: 'keybox', hidden: true }, field('Чей ключ', provider), field('Ключ API', key, settings.persistentKeys ? 'Шифруется и остаётся на этом компьютере.' : 'Система не даёт шифровать, поэтому ключ сохранится только до закрытия приложения.'), where);
  const error = h('p', { class: 'state bad', role: 'alert' });
  const go = h('button', { type: 'submit', class: 'primary' }, 'Начать');

  const select = (next: Way) => {
    way = next;
    for (const r of radios) r.checked = r.value === next;
    keyBox.hidden = next !== 'key';
    error.textContent = '';
  };
  async function probe(): Promise<void> {
    const [claude, ollama] = await Promise.all([picker.load('claude-code', true), picker.load('ollama', true)]);
    states['claude-code'].textContent = claude.error ? 'Не найден. Установите его и войдите командой claude.' : 'Найден на этом компьютере. Ключ не нужен.';
    states.ollama.textContent = ollama.error ? 'Не запущена. Отвечает моделями с этого компьютера, без интернета.' : `Запущена, моделей: ${ollama.models.length}. Ключ не нужен.`;
    again.hidden = !claude.error && !ollama.error;
    if (way === 'claude-code' && claude.error) select(ollama.error ? 'key' : 'ollama');
  }

  return new Promise((resolve) => {
    let ready = false;
    const form = h('form', { on: { submit: async (e: Event) => {
      e.preventDefault();
      const id: ProviderId = way === 'key' ? (provider.value as KeyedProvider) : way;
      if (way === 'key') {
        if (!key.value.trim()) { error.textContent = 'Вставьте ключ или выберите другой способ.'; key.focus(); return; }
        await brain.setKey(provider.value as KeyedProvider, key.value);
      }
      go.disabled = true;
      go.textContent = 'Проверяю…';
      const { models, error: failed, kind } = await picker.load(id, true);
      go.disabled = false;
      go.textContent = 'Начать';
      if (failed) { const t = explain(kind, id, failed); error.textContent = `${t.title}. ${t.text}`; return; }
      // У OpenAI и OpenRouter список длинный и первая модель случайна: выбирает человек.
      picker.remember({ provider: id, model: id === 'claude-code' ? 'default' : id === 'ollama' || id === 'anthropic' ? models[0] ?? '' : '' });
      ready = true;
      dialog.close();
    } } },
    h('h1', { id: 'welcome-title' }, 'Скиллы, по которым работает ваш ИИ'),
    h('p', { class: 'lead' }, `${base.notes ? `В галактике ${skillsCount(base.notes)}` : 'Галактика хранит скиллы'}: пошаговые инструкции с примерами и проверкой. Подключите модель, и она будет работать по ним.`),
    h('fieldset', {}, h('legend', {}, 'Чем отвечать'), option('claude-code', 'Claude Code'), option('key', 'Модель по ключу API'), keyBox, option('ollama', 'Ollama'), again),
    error,
    h('div', { class: 'row' }, go, h('button', { type: 'button', on: { click: () => dialog.close() } }, 'Пока только посмотреть')));
    dialog.replaceChildren(form);
    dialog.addEventListener('close', () => { localStorage.setItem('welcomed', 'yes'); resolve(ready); }, { once: true });
    dialog.showModal();
    radios[0].focus();
    void probe();
  });
}
