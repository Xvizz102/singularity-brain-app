import type { Id, Project } from '../../shared/agents';
import { $, brain, errorText, h, iconButton } from './dom';
import { type ModelPicker, setProjectModel } from './models';
import { field } from './settings';

/** Небольшое окно с формой. submit бросает ошибку: окно остаётся, введённое не теряется. */
export function sheet(title: string, lead: string, fields: Node[], buttons: { text: string; value: string }[], submit: (value: string) => Promise<void>): void {
  const dialog = $<HTMLDialogElement>('sheet');
  const error = h('p', { class: 'state bad', role: 'alert' });
  const keys = buttons.map((b, i) => h('button', { type: 'submit', value: b.value, class: i ? '' : 'primary' }, b.text));
  const form = h('form', { on: { submit: async (e: SubmitEvent) => {
    e.preventDefault();
    error.textContent = '';
    for (const k of keys) k.disabled = true;
    try {
      await submit((e.submitter as HTMLButtonElement | null)?.value ?? buttons[0].value);
      dialog.close();
    } catch (cause) { error.textContent = errorText(cause); } finally { for (const k of keys) k.disabled = false; }
  } } }, h('h1', { id: 'sheet-title' }, title), h('p', { class: 'soft' }, lead), ...fields, error, h('div', { class: 'row' }, ...keys));
  dialog.replaceChildren(iconButton('close', 'Закрыть', () => dialog.close(), 'Esc'), form);
  dialog.showModal();
  form.querySelector<HTMLElement>('input, textarea')?.focus();
}

export function newProject(picker: ModelPicker, done: (project: Project) => Promise<void>): void {
  const name = h('input', { required: true, maxLength: 80, autocomplete: 'off', spellcheck: true });
  const instructions = h('textarea', { rows: 4, class: 'prose' });
  sheet('Новый проект', 'Один проект держит вместе папку, чаты, агентов и память.', [
    field('Название', name),
    field('Инструкции для агентов', instructions, 'Необязательно. Что за проект, что важно, чего не делать. Их увидит каждый агент.'),
  ], [{ text: 'Создать и выбрать папку…', value: 'folder' }, { text: 'Создать без папки', value: 'plain' }], async (value) => {
    if (!name.value.trim()) throw new Error('Назовите проект.');
    const model = picker.preferred;
    let project = await brain.createProject({ name: name.value.trim() });
    if (instructions.value.trim()) project = await brain.updateProject({ id: project.id, patch: { instructions: instructions.value.trim() } });
    if (model.model) project = (await setProjectModel(project, { coordinator: model, worker: model })).project;
    if (value === 'folder') project = (await brain.chooseFolder({ id: project.id })) ?? project;
    await done(project);
  });
}

/** Название треда берётся из первой строки задачи: отдельного поля для него не нужно. */
export const titleOf = (task: string): string => {
  const line = task.trim().split('\n')[0].replace(/\s+/g, ' ');
  return line.length <= 60 ? line : `${line.slice(0, 60).replace(/\s\S*$/, '')}…`;
};
export function newThread(project: Project, done: (id: Id) => Promise<void>): void {
  const task = h('textarea', { rows: 5, class: 'prose', required: true, on: { keydown: (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); task.form?.requestSubmit(); }
  } } });
  sheet(`Новый тред в «${project.name}»`, 'Тред ведёт одну задачу и может сам создавать субагентов.', [field('Что сделать', task)],
    [{ text: 'Запустить тред', value: 'go' }], async () => {
      const text = task.value.trim();
      if (!text) throw new Error('Опишите задачу.');
      const agent = await brain.newThread({ projectId: project.id, title: titleOf(text) });
      await done(agent.id);
      await brain.sendTo({ agentId: agent.id, text });
    });
}
