import type { UpdateState } from '../../shared/types';
import { brain, h } from './dom';

let state: UpdateState | null = null;
const listeners = new Set<() => void>();
const set = (next: UpdateState) => { state = next; for (const f of listeners) f(); };

export async function initUpdates(changed: () => void): Promise<void> {
  listeners.add(changed);
  brain.onUpdate(set);
  set(await brain.updateState());
}

function describe(s: UpdateState): string {
  const to = s.newVersion ? ` ${s.newVersion}` : '';
  switch (s.status) {
    case 'checking': return 'Проверяю…';
    case 'downloading': return `Скачиваю версию${to}${s.percent === undefined ? '' : `, ${Math.round(s.percent)} %`}`;
    case 'ready': return `Версия${to} скачана. Она встанет после перезапуска.`;
    case 'available': return `Вышла версия${to}. Скачайте её и замените приложение.`;
    case 'current': return 'У вас последняя версия';
    case 'error': return `Не получилось обновить. ${s.message ?? 'Проверьте интернет и попробуйте снова.'}`;
    case 'disabled': return s.message ?? 'В этой сборке обновления выключены.';
    default: return '';
  }
}

/** Кнопка действия: одна и та же в уведомлении и в настройках. */
function action(s: UpdateState): HTMLElement | null {
  if (s.status === 'ready') {
    return h('button', { type: 'button', class: 'primary', disabled: s.busy, title: s.busy ? 'Дождитесь конца ответа' : '', on: { click: () => void brain.installUpdate() } }, 'Перезапустить и обновить');
  }
  return s.status === 'available' && s.url ? h('a', { href: s.url }, 'Скачать') : null;
}

let hidden = '';
/** Уведомление над сценой: только когда человеку есть что сделать. */
export function updateNotice(redraw: () => void): HTMLElement | null {
  if (!state || !['ready', 'available'].includes(state.status) || hidden === state.newVersion) return null;
  const s = state;
  return h('p', { class: 'chip', role: 'status' }, s.status === 'ready' ? `Готово обновление ${s.newVersion ?? ''}` : `Вышла версия ${s.newVersion ?? ''}`, action(s),
    h('button', { type: 'button', on: { click: () => { hidden = s.newVersion ?? ''; redraw(); } } }, 'Позже'));
}

export function updateSection(): HTMLElement {
  const box = h('section', {});
  const draw = () => {
    if (!state) return;
    if (!box.isConnected && box.childElementCount) { listeners.delete(draw); return; }
    const s = state, off = s.status === 'disabled', working = s.status === 'checking' || s.status === 'downloading';
    const focused = box.contains(document.activeElement) ? (document.activeElement as HTMLElement).id : '';
    const auto = h('input', { type: 'checkbox', id: 'auto-update', checked: s.auto, disabled: off });
    auto.addEventListener('change', async () => set(await brain.setAutoUpdate(auto.checked)));
    box.replaceChildren(h('h2', {}, `Версия ${s.version}`),
      h('p', { class: `state ${s.status === 'error' ? 'bad' : s.status === 'current' || s.status === 'ready' ? 'good' : ''}`, role: 'status' }, describe(s)),
      s.status === 'ready' && s.busy ? h('p', { class: 'soft' }, 'Модель ещё отвечает. Кнопка включится, когда ответ закончится.') : '',
      h('div', { class: 'row' }, action(s) ?? '', h('button', { type: 'button', id: 'check-update', disabled: off || working, on: { click: async () => set(await brain.checkUpdate()) } }, 'Проверить обновления')),
      h('label', { class: 'check', htmlFor: 'auto-update' }, auto, 'Обновлять автоматически'));
    if (focused) document.getElementById(focused)?.focus();
  };
  listeners.add(draw);
  draw();
  return box;
}
