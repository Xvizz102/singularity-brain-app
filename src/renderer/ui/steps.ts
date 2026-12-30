import type { ToolStep } from '../../shared/types';
import { skillOf } from '../world';
import { h, icon, skillsCount, plural } from './dom';
import { noteLink, noteRef } from './notes';

/** Что агент делает и что сделал. Незнакомый инструмент показывается своим именем. */
export const VERBS: Record<string, [string, string]> = {
  search_knowledge: ['Ищет в базе', 'Поиск в базе'],
  route: ['Подбирает скиллы', 'Подобраны скиллы'],
  read_skill: ['Читает скилл', 'Прочитан скилл'],
  run_script: ['Выполняет скрипт', 'Скрипт'],
  list_scripts: ['Смотрит скрипты', 'Список скриптов'],
  save_script: ['Сохраняет скрипт', 'Сохранён скрипт'],
  spawn_thread: ['Создаёт тред', 'Создан тред'],
  spawn_agent: ['Создаёт субагента', 'Создан субагент'],
  message_agent: ['Пишет агенту', 'Написал агенту'],
  list_agents: ['Смотрит агентов', 'Список агентов'],
  stop_agent: ['Останавливает агента', 'Остановлен агент'],
  swarm_start: ['Собирает рой', 'Собран рой'],
  board_post: ['Пишет на общую доску', 'Записал на доску'],
  board_read: ['Читает общую доску', 'Прочитана доска'],
  ask_user: ['Спрашивает вас', 'Вопрос вам'],
  list_files: ['Смотрит папку', 'Папка'],
  search_files: ['Ищет в файлах', 'Поиск в файлах'],
  read_file: ['Читает файл', 'Прочитан файл'],
  write_file: ['Пишет файл', 'Записан файл'],
  edit_file: ['Правит файл', 'Изменён файл'],
  run_command: ['Выполняет команду', 'Команда'],
  fetch_page: ['Открывает страницу', 'Страница'],
  own_skill_read: ['Читает свой скилл', 'Прочитан свой скилл'],
  own_skill_create: ['Пишет свой скилл', 'Написан свой скилл'],
  own_skill_update: ['Улучшает свой скилл', 'Свой скилл улучшен'],
  own_skill_feedback: ['Оценивает скилл', 'Скилл оценён'],
  plugin_search: ['Ищет плагины', 'Поиск плагинов'],
  plugin_compare: ['Сравнивает плагины', 'Плагины сравнены'],
  plugin_install: ['Готовит установку плагина', 'Установка плагина'],
  plugin_rollback: ['Откатывает плагин', 'Откат плагина'],
  computer_list: ['Смотрит папку на компьютере', 'Просмотрена папка'],
  computer_search: ['Ищет файлы на компьютере', 'Поиск файлов на компьютере'],
  computer_read: ['Читает файл на компьютере', 'Прочитан файл'],
  computer_write: ['Пишет файл на компьютере', 'Записан файл'],
  computer_edit: ['Правит файл на компьютере', 'Изменён файл'],
  computer_move: ['Перемещает', 'Перемещено'],
  computer_trash: ['Убирает в корзину', 'Убрано в корзину'],
  computer_open: ['Открывает', 'Открыто'],
  computer_windows: ['Смотрит список окон', 'Список окон'],
  computer_screenshot: ['Делает снимок экрана', 'Снимок экрана'],
  clipboard_read: ['Читает буфер обмена', 'Прочитан буфер обмена'],
  clipboard_write: ['Пишет в буфер обмена', 'Записано в буфер обмена'],
  propose_skill: ['Предлагает скилл', 'Предложен скилл'],
  update_memory: ['Дополняет память проекта', 'Память проекта дополнена'],
};

export function stepText({ name, detail, state }: ToolStep): string {
  const verb = VERBS[name]?.[state === 'run' ? 0 : 1] ?? name;
  const what = name === 'read_skill' ? noteRef(detail)?.title ?? detail : detail;
  return `${verb}${what ? `: ${what}` : ''}`;
}

function stepRow(step: ToolStep, fresh: boolean): HTMLElement {
  const notes = step.ids.flatMap((id) => noteRef(id) ?? []);
  const result = step.state === 'fail' ? ', не сработало' : step.name === 'search_knowledge' && step.state === 'ok' ? `, нашлось ${notes.length}` : '';
  return h('li', { class: `${step.state}${fresh ? ' fresh' : ''}` },
    step.state === 'run' ? h('span', { class: 'spin' }) : icon(step.state === 'ok' ? 'check' : 'cross'),
    h('div', {}, stepText(step), result && h('span', {}, result),
      step.name !== 'read_skill' && notes.length > 0 && h('div', { class: 'links' }, ...notes.slice(0, 12).map((n) => noteLink(n)))));
}

/** Ход работы: пока ответ идёт, видна последняя строка, остальное по клику. */
export function stepsBlock(steps: ToolStep[], live: boolean, open: boolean): HTMLDetailsElement {
  const read = new Set(steps.flatMap((s) => s.ids.map(skillOf))).size;
  const failed = steps.filter((s) => s.state === 'fail').length;
  const running = steps.findLast((s) => s.state === 'run');
  const summary = live && running
    ? [h('span', { class: 'spin' }), stepText(running)]
    : [icon('eye'), [plural(steps.length, 'действие', 'действия', 'действий'), read && skillsCount(read), failed && `не сработало: ${failed}`].filter(Boolean).join(', ')];
  return h('details', { class: 'steps', open }, h('summary', {}, ...summary), h('ol', {}, ...steps.map((s) => stepRow(s, live && s.state === 'run'))));
}
