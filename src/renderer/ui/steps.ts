import type { ToolStep } from '../../shared/types';
import { h, icon, notesCount, plural } from './dom';
import { noteLink, noteRef } from './notes';

/** Что агент делает и что сделал. Незнакомый инструмент показывается своим именем. */
const VERBS: Record<string, [string, string]> = {
  search_knowledge: ['Ищет в базе', 'Поиск в базе'],
  get_note: ['Читает заметку', 'Заметка'],
  list_categories: ['Смотрит категории', 'Список категорий'],
  get_checklist: ['Берёт чек-лист', 'Чек-лист'],
  run_script: ['Выполняет скрипт', 'Скрипт'],
  list_scripts: ['Смотрит скрипты', 'Список скриптов'],
  save_script: ['Сохраняет скрипт', 'Сохранён скрипт'],
  spawn_thread: ['Создаёт тред', 'Создан тред'],
  spawn_agent: ['Создаёт субагента', 'Создан субагент'],
  message_agent: ['Пишет агенту', 'Написал агенту'],
  list_agents: ['Смотрит агентов', 'Список агентов'],
  stop_agent: ['Останавливает агента', 'Остановлен агент'],
  ask_user: ['Спрашивает вас', 'Вопрос вам'],
  list_files: ['Смотрит папку', 'Папка'],
  search_files: ['Ищет в файлах', 'Поиск в файлах'],
  read_file: ['Читает файл', 'Прочитан файл'],
  write_file: ['Пишет файл', 'Записан файл'],
  edit_file: ['Правит файл', 'Изменён файл'],
  run_command: ['Выполняет команду', 'Команда'],
  fetch_page: ['Открывает страницу', 'Страница'],
  propose_note: ['Предлагает заметку', 'Предложена заметка'],
  update_memory: ['Дополняет память проекта', 'Память проекта дополнена'],
};

export function stepText({ name, detail, state }: ToolStep): string {
  const verb = VERBS[name]?.[state === 'run' ? 0 : 1] ?? name;
  const what = name === 'get_note' || name === 'get_checklist' ? noteRef(detail)?.title ?? detail : detail;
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
export function stepsBlock(steps: ToolStep[], live: boolean, open: boolean): HTMLDetailsElement {
  const read = new Set(steps.flatMap((s) => s.ids)).size;
  const failed = steps.filter((s) => s.state === 'fail').length;
  const running = steps.findLast((s) => s.state === 'run');
  const summary = live && running
    ? [h('span', { class: 'spin' }), stepText(running)]
    : [icon('eye'), [plural(steps.length, 'действие', 'действия', 'действий'), read && notesCount(read), failed && `не сработало: ${failed}`].filter(Boolean).join(', ')];
  return h('details', { class: 'steps', open }, h('summary', {}, ...summary), h('ol', {}, ...steps.map((s) => stepRow(s, live && s.state === 'run'))));
}
