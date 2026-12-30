import type { Id, Project } from '../../shared/agents';
import type { ComputerAction, ComputerState, ComputerUndo } from '../../shared/computer';
import type { World } from '../world';
import { act, brain, errorNode, h, icon, when } from './dom';
import { VERBS } from './steps';

const RESULT: Record<ComputerAction['result'], string> = { done: '', denied: 'вы отказали', failed: 'не вышло' };
const UNDO: Record<ComputerUndo['kind'], string> = { write: 'Записан файл', move: 'Перемещено', trash: 'Убрано в корзину' };
const PAGE = 30;

/** Раздел «Доступ к компьютеру» в проекте. Включение и каждое действие подтверждает системное окно, здесь только состояние и отмена. */
export function computerSection(project: Project, world: World): HTMLElement {
  const body = h('div', { class: 'computer' }), error = h('div', { role: 'alert' });
  let shown = PAGE, open = false;

  const run = (work: () => Promise<unknown>) => async () => {
    error.replaceChildren();
    try { await work(); } catch (e) { error.replaceChildren(errorNode(e)); }
    await draw();
  };
  const who = (id: Id): string => { const a = world.agents.get(id); return a ? world.name(a) : 'удалённый агент'; };

  async function draw(): Promise<void> {
    let state: ComputerState, log: ComputerAction[], undos: ComputerUndo[];
    try { [state, log, undos] = await Promise.all([brain.computer(project.id), brain.computerLog(project.id), brain.computerUndos(project.id)]); } catch (e) { body.replaceChildren(errorNode(e, 'Не удалось узнать, что разрешено.')); return; }
    log = [...log].reverse();
    undos = [...undos].reverse();
    const toggle = h('input', { type: 'checkbox', role: 'switch', checked: state.enabled });
    // Галочка встаёт только после согласия в системном окне.
    toggle.addEventListener('click', (e) => { e.preventDefault(); void run(() => brain.setComputer({ projectId: project.id, on: !state.enabled }))(); });
    body.replaceChildren(
      h('label', { class: 'check' }, toggle, 'Разрешить просить файлы и программы вне папки проекта'),
      ...(state.enabled || state.grants.length ? [h('h3', {}, 'Папки, открытые насовсем'),
        state.grants.length
          ? h('ul', { class: 'lines' }, ...state.grants.map((g) => h('li', {}, h('span', { class: 'entry' }, icon('folder'), h('span', {}, h('b', { class: 'path' }, g.root), h('small', {}, g.write ? 'Чтение и запись' : 'Только чтение'))),
            h('button', { type: 'button', 'aria-label': `Закрыть доступ: ${g.root}`, on: { click: () => void run(() => brain.revokeComputer({ projectId: project.id, root: g.root }))() } }, 'Закрыть доступ'))))
          : h('p', { class: 'soft' }, 'Пока ни одной. Папка появится здесь, когда вы ответите «всегда» в окне разрешения.')] : []),
      ...(undos.length ? [h('h3', {}, 'Что агенты поменяли'), h('ul', { class: 'lines' }, ...undos.slice(0, 10).map((u) => h('li', {},
        h('span', { class: 'entry' }, h('span', {}, h('b', { class: 'path' }, u.path), h('small', {}, `${UNDO[u.kind]}, ${when(u.at)}`))),
        u.reverted ? h('span', { class: 'tag' }, 'возвращено') : act('undo', 'Вернуть', () => void run(() => brain.undoComputer({ projectId: project.id, id: u.id }))()))))] : []),
      ...(log.length ? [h('details', { open, on: { toggle: (e: Event) => { open = (e.target as HTMLDetailsElement).open; } } }, h('summary', {}, `Журнал: ${log.length}`),
        h('ul', { class: 'lines log' }, ...log.slice(0, shown).map((a) => h('li', {}, h('span', { class: 'entry' }, h('span', {}, `${VERBS[a.tool]?.[a.result === 'done' ? 1 : 0] ?? a.tool}${a.target ? ': ' : ''}`, a.target && h('span', { class: 'path' }, a.target),
          h('small', {}, `${who(a.agentId)}, ${when(a.at)}`))), RESULT[a.result] && h('span', { class: `tag ${a.result === 'failed' ? 'bad' : 'warn'}` }, RESULT[a.result])))),
        log.length > shown && h('button', { type: 'button', class: 'link', on: { click: () => { shown += PAGE; void draw(); } } }, 'Показать ещё'))] : []),
    );
  }
  void draw();
  return h('section', {}, h('h2', {}, 'Доступ к компьютеру'),
    h('p', { class: 'soft' }, 'Агенты смогут открывать файлы и программы, читать буфер обмена и делать снимки экрана. Каждую новую папку и действие вы разрешаете в системном окне. Ключи, пароли и системные папки закрыты всегда.'), body, error);
}
