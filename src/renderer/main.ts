import type { Id, Project } from '../shared/agents';
import type { Graph } from '../shared/types';
import { isCenter, isShape, mountGalaxy } from './galaxy';
import { mountList } from './galaxy/fallback';
import type { CameraMode, GalaxyHandle, Insets, Look, Quality, SceneAgent } from './galaxy/types';
import { agentsScreen } from './ui/agents';
import { CameraBar } from './ui/camera';
import { ChatPanel } from './ui/chat';
import { $, act, agentColor, brain, h, icon, skillsCount, shortcut } from './ui/dom';
import { ModelPicker, setProjectModel } from './ui/models';
import { renderNote } from './ui/note';
import { indexNotes, localize } from './ui/notes';
import { baseChanged, notesScreen } from './ui/editor';
import { type Command, Palette } from './ui/palette';
import { Panels } from './ui/panels';
import { pluginsScreen } from './ui/plugins';
import { projectScreen } from './ui/project';
import { type Section, SettingsDialog } from './ui/settings';
import { newProject, newThread } from './ui/sheet';
import { type Badges, Side } from './ui/side';
import { skillsScreen } from './ui/skills';
import { initUpdates, updateNotice } from './ui/updates';
import { type Context, type View, Views } from './ui/views';
import { welcome } from './ui/welcome';
import { commandsScreen, editsScreen } from './ui/work';
import { skillOf, World } from './world';
import './style.css';

const stored = <T>(key: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? '') as T; } catch { return fallback; } };

const initial = await brain.graph();
let graph: Graph = localize(initial.graph);
let errors = initial.errors;
let insets: Insets = { left: 0, right: 0, top: 0, bottom: 0 };
let galaxy: GalaxyHandle | undefined;
let flat = false;
let openNote: string | null = null;
let agentId: Id | undefined;

/** Что подсвечено: найденное важнее прочитанного, пока открыт поиск. */
const read = new Set<string>();
let hits: string[] | null = null;

const seen = { '*': Date.now(), ...stored<Record<Id, number>>('seen', {}) };
localStorage.setItem('seen', JSON.stringify(seen));
const world = new World(seen, (next) => localStorage.setItem('seen', JSON.stringify(next)));
indexNotes(graph);
const panels = new Panels((next) => { insets = next; galaxy?.setInsets(next); });

// --- Сцена ---
const camera = new CameraBar((mode) => {
  galaxy?.setCameraMode(mode);
  follow();
  // Клавиши полёта слушает сама сцена, поэтому фокус переходит к ней и не остаётся в чате.
  if (mode === 'free') $('galaxy').querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
}, () => ships());
const quality = () => localStorage.getItem('quality') ?? 'auto';
const look = (): Look => {
  const { shape, center } = stored<Partial<Look>>('look', {});
  return { shape: isShape(shape) ? shape : 'spiral', center: isCenter(center) ? center : 'hole' };
};
function mount(): void {
  const old = galaxy;
  old?.dispose();
  const on = {
    select: (id: string | null) => void showNote(id, false),
    camera: (mode: CameraMode) => camera.sync(mode),
    agent: (id: string) => void openAgent(id),
    section: (_skill: string, id: string) => void showNote(id, false),
  };
  try {
    galaxy = mountGalaxy($('galaxy'), graph, on, { quality: quality() as Quality | 'auto', insets, cameraMode: camera.mode, cameraSpeed: camera.speed, intro: !old, ...look() });
    flat = false;
  } catch {
    galaxy = mountList($('galaxy'), graph, on, insets);
    flat = true;
  }
  camera.show(!flat);
  light();
  ships();
  if (openNote) galaxy.focus(openNote);
}

function light(): void {
  galaxy?.highlight(hits ?? [...read]);
  notices();
}

/** Работающие агенты летят кораблями. Закончивший виден ещё немного, чтобы было понятно, кто именно долетел. */
const LANDING_MS = 6000;
const landed = new Map<Id, number>();
function ships(): void {
  const now = Date.now(), fleet: SceneAgent[] = [];
  if (camera.ships) {
    const flying = new Set([...world.agents.values()].filter((a) => a.state === 'working' || a.state === 'needs_you').map((a) => a.id));
    for (const a of world.agents.values()) {
      const active = flying.has(a.id), late = now - (landed.get(a.id) ?? 0) < LANDING_MS;
      if (!active && !late) continue;
      if (active) landed.set(a.id, now);
      fleet.push({
        id: a.id, title: world.name(a), color: agentColor(a.id),
        state: a.state === 'needs_you' ? 'needs_you' : active ? 'working' : 'done',
        ...(a.parentId && { parentId: a.parentId }),
      });
    }
    if (fleet.some((a) => a.state === 'done')) setTimeout(ships, LANDING_MS + 50);
  }
  galaxy?.setAgents(fleet);
}
/** В режиме слежения камера держит корабль открытого агента. */
function follow(): void {
  const state = agentId && world.agents.get(agentId)?.state;
  galaxy?.focusAgent(camera.mode === 'follow' && !openNote && agentId && state === 'working' ? agentId : null);
}

function onRead(ids: string[], by?: Id): void {
  if (by && camera.ships) galaxy?.agentRead(by, ids);
  else galaxy?.read(ids);
  // Подсветка приглушает остальные заметки, поэтому её зажигает только открытый агент и его дети.
  if (by && !world.path(by).some((a) => a.id === agentId)) return;
  for (const id of ids) read.add(skillOf(id));
  light();
}

/** Наведение на строку поиска или ссылку зажигает ту же заметку в сцене. */
let peeked: string | null = null;
function peek(id: string | null): void {
  if (id === peeked) return;
  peeked = id;
  galaxy?.hover(id);
}
const peekAt = (e: Event) => {
  const target = e.target as HTMLElement;
  if (!target.closest('#palette')) peek(target.closest<HTMLElement>('[data-note]')?.dataset.note ?? null);
};
document.addEventListener('pointerover', (e) => { if (!$('galaxy').contains(e.target as Node)) peekAt(e); else peek(null); });
document.addEventListener('focusin', (e) => { if ((e.target as HTMLElement).matches(':focus-visible')) peekAt(e); });

/** Сообщения поверх сцены: пустая база, ошибки файлов, нет 3D, что прочитал агент. */
let dismissed = '';
function notices(): void {
  const action = (text: string, run: () => void) => h('button', { type: 'button', on: { click: run } }, text);
  const known = errors.join('\n');
  const list: HTMLElement[] = [];
  if (!graph.nodes.length) {
    list.push(h('section', { class: 'blank' }, h('h2', {}, 'База пуста'),
      h('p', {}, 'Создайте первый скилл или выберите папку, где лежат готовые.'),
      h('div', { class: 'row' }, act('plus', 'Создать скилл', () => views.go({ name: 'notes', create: true }), 'primary'), action('Выбрать папку…', () => void chooseBase(false)), action('Перечитать файлы', () => void reload()))));
  }
  if (flat && graph.nodes.length) list.push(h('p', { class: 'chip' }, icon('alert'), 'Видеокарта не дала запустить 3D, поэтому база показана списком.'));
  if (known && known !== dismissed) {
    list.push(h('p', { class: 'chip', role: 'alert' }, icon('alert'), `Не загрузилось файлов или связей: ${errors.length}`,
      action('Показать', () => void settings.open('base')), action('Скрыть', () => { dismissed = known; notices(); })));
  }
  if (!hits && read.size) {
    list.push(h('p', { class: 'chip' }, icon('eye'), `Агент прочитал: ${skillsCount(read.size)}`, action('Погасить', () => { read.clear(); light(); })));
  }
  const update = updateNotice(notices);
  if (update) list.push(update);
  $('notices').replaceChildren(...list);
}

// --- База ---
function setBase(state: { graph: Graph; errors: string[] }): void {
  graph = localize(state.graph);
  errors = state.errors;
  indexNotes(graph);
  for (const id of read) if (!graph.nodes.some((n) => n.id === id)) read.delete(id);
  galaxy?.setGraph(graph);
  light();
  if (openNote) void showNote(openNote, false);
}
const reload = async () => setBase(await brain.reload());
async function chooseBase(builtIn: boolean): Promise<void> {
  const state = await brain.chooseKnowledge(builtIn);
  if (state) setBase(state);
}

// --- Заметка ---
let noteRun = 0;
async function showNote(id: string | null, fly = true): Promise<void> {
  const run = ++noteRun;
  const note = id ? await brain.noteDoc(skillOf(id)) : null;
  if (run !== noteRun) return;
  const wasOpen = openNote;
  openNote = note?.id ?? null;
  if (note) renderNote(note, world, (agent) => void openAgent(agent), id !== note.id ? id! : undefined);
  panels.setNote(Boolean(note));
  if (note && fly) galaxy?.focus(note.id);
  if (!note && fly && wasOpen) galaxy?.reset();
  follow();
}
const closeNote = () => {
  const inside = $('note').contains(document.activeElement);
  void showNote(null).then(() => { if (inside) $('galaxy').querySelector<HTMLElement>('[tabindex="0"]')?.focus(); });
};
$('close-note').addEventListener('click', closeNote);
$('edit-note').append(icon('edit'), 'Править');
$('edit-note').addEventListener('click', () => { const id = openNote; if (id && views.go({ name: 'notes', edit: id })) void showNote(null, false); });

// --- Проекты и агенты ---
const project = (): Project | undefined => world.project(agentId ? world.agents.get(agentId)?.projectId : undefined) ?? world.projects.find((p) => !p.archived);

async function openAgent(id: Id): Promise<void> {
  if (!world.agents.has(id)) return;
  const before = project()?.id;
  agentId = id;
  localStorage.setItem('agent', id);
  side.current = id;
  side.draw();
  panels.closeOver();
  panels.setChat(true);
  if (openNote && panels.narrow) void showNote(null, false);
  if (project()?.id !== before) { read.clear(); light(); views.switched(); }
  follow();
  await chat.open(id);
}
/** Открытого агента не стало: переходим к координатору того же проекта или к любому другому. */
function settle(projectId?: Id): void {
  const next = (projectId && world.coordinator(projectId)) || world.projects.filter((p) => !p.archived).map((p) => world.coordinator(p.id)).find(Boolean);
  if (next) void openAgent(next.id);
  else { agentId = undefined; side.current = undefined; chat.clear(); side.draw(); }
}
async function removeAgent(id: Id): Promise<void> {
  const agent = world.agents.get(id);
  if (!agent) return;
  const kids = world.under(id).length;
  if (!confirm(`Удалить «${agent.title}»${kids ? ` и его субагентов: ${kids}` : ''}? Вернуть переписку не получится.`)) return;
  const open = agentId === id || world.under(id).some((a) => a.id === agentId);
  await brain.deleteAgent(id);
  world.removeAgent(id);
  if (open) settle(agent.projectId);
}
async function adopt(next: Project): Promise<void> {
  world.setProject(next);
  world.addAgents(await brain.agents(next.id));
  const lead = world.coordinator(next.id);
  if (lead) await openAgent(lead.id);
}
const createProject = () => newProject(picker, adopt);
const createThread = (id = project()?.id) => {
  const target = world.project(id);
  if (target) newThread(target, async (thread) => { world.addAgents(await brain.agents(target.id)); await openAgent(thread); });
};

const picker = new ModelPicker(() => void settings.open('models'));
const chat = new ChatPanel(world, picker, {
  settings: () => void settings.open('models'),
  open: (id) => void openAgent(id),
  asked: () => { read.clear(); light(); },
  remove: (id) => void removeAgent(id),
  crew: () => goto({ name: 'agents' }),
  limit: () => views.go({ name: 'project', focus: 'limit' }),
  create: () => createProject(),
});
const badges: Badges = { proposals: 0, skills: 0 };
const context: Context = {
  world, picker, project, removeAgent, gone: () => settle(),
  open: (id) => void openAgent(id),
  go: (view) => views.go(view),
  note: (id) => void showNote(id),
  galaxy: () => galaxy,
  badges: (next) => { Object.assign(badges, next); side.draw(); },
};
const side = new Side(world, {
  open: (id) => void openAgent(id), create: createProject, thread: createThread,
  go: (view) => views.go(view), palette: () => palette.open(), settings: () => void settings.open(),
});
side.badges = badges;
const views = new Views(context, {
  agents: agentsScreen, edits: editsScreen, commands: commandsScreen, project: projectScreen, notes: notesScreen, skills: skillsScreen, plugins: pluginsScreen,
}, (view) => {
  side.view = view;
  side.draw();
  document.body.classList.toggle('working', view.name !== 'galaxy');
  panels.closeOver();
  panels.setWork(view.name !== 'galaxy');
});
/** Показать экран и поставить фокус на его заголовок: переход с клавиатуры не должен терять место. */
const goto = (view: View) => { if (views.go(view)) $('work').querySelector<HTMLElement>('h1')?.focus({ preventScroll: true }); };

world.on((change) => {
  if (change.type !== 'list') return;
  ships();
  follow();
  const waiting = world.waiting().length;
  document.title = waiting ? `(${waiting}) Singularity Brain` : 'Singularity Brain';
});
const countSkills = () => brain.skills().then(({ skills }) => context.badges({ skills: skills.filter((s) => s.pending || s.state === 'draft').length }), () => {});
brain.onAgent((e) => {
  world.apply(e);
  if (e.type === 'read') onRead(e.ids, e.agentId);
  // Огоньки между кораблями: только картинка, модели о них не знают.
  if (e.type === 'signal' && camera.ships) galaxy?.signal(e.from, e.to);
});
brain.onRead((ids) => onRead(ids));
brain.onPack((e) => {
  views.pack(e);
  if (e.type === 'changed' && e.what === 'skills') void countSkills();
});
brain.onKnowledge(async (e) => {
  context.badges({ proposals: e.proposals });
  setBase(await brain.graph());
  baseChanged();
});

// --- Быстрый переход ---
const commands = (): Command[] => {
  const here = project(), busy = world.working().length + world.waiting().length;
  const archived = world.projects.filter((p) => p.archived);
  return [
    ...(here ? [{ title: 'Новый тред', hint: here.name, icon: 'plus' as const, run: () => createThread() }] : []),
    { title: 'Новый проект', icon: 'folder', run: createProject },
    { title: 'Новый скилл в базе', icon: 'edit', run: () => goto({ name: 'notes', create: true }) },
    ...(busy ? [{ title: 'Остановить всех агентов', hint: `Заняты: ${busy}`, icon: 'stop' as const, run: () => void brain.stopAll() }] : []),
    { title: 'Показать галактику', hint: `${shortcut('1')}`, icon: 'orbit', run: () => goto({ name: 'galaxy' }) },
    ...(here ? [
      { title: 'Агенты проекта', hint: shortcut('2'), icon: 'tree' as const, run: () => goto({ name: 'agents' }) },
      { title: 'Правки файлов', hint: shortcut('3'), icon: 'diff' as const, run: () => goto({ name: 'edits' }) },
      { title: 'Команды и их вывод', hint: shortcut('4'), icon: 'terminal' as const, run: () => goto({ name: 'commands' }) },
      { title: 'Настройки проекта', hint: shortcut('5'), icon: 'sliders' as const, run: () => goto({ name: 'project' }) },
    ] : []),
    { title: 'База: ветки, предложения, правки', icon: 'book', run: () => goto({ name: 'notes' }) },
    { title: 'Свои скиллы', icon: 'spark', run: () => goto({ name: 'skills' }) },
    { title: 'Найти или добавить плагин', icon: 'plug', run: () => goto({ name: 'plugins' }) },
    { title: 'Форма и центр галактики', icon: 'orbit', run: () => void settings.open('view') },
    { title: 'Модели и ключи', icon: 'key', run: () => void settings.open('models') },
    { title: 'Настройки', hint: shortcut(','), icon: 'settings', run: () => void settings.open() },
    ...archived.map((p) => ({ title: `Вернуть из архива: ${p.name}`, icon: 'undo' as const, run: () => void brain.updateProject({ id: p.id, patch: { archived: false } }).then(adopt) })),
  ];
};
const palette = new Palette(world, {
  open: (id) => void openAgent(id),
  note: (id) => void showNote(id).then(() => $('note-title').focus({ preventScroll: true })),
  skill: (id) => goto({ name: 'skills', id }),
  commands, peek,
  hits: (ids) => { if (ids || hits) { hits = ids; light(); } },
});

// --- Настройки ---
const baseInfo = () => ({ notes: graph.nodes.filter((n) => n.kind === 'skill').length, categories: graph.categories.length, errors });
const settings = new SettingsDialog(picker, {
  base: baseInfo, reload, chooseBase, quality,
  speed: () => camera.speed,
  setSpeed: (speed) => { camera.setSpeed(speed); galaxy?.setCameraSpeed(speed); },
  setQuality: (q) => { localStorage.setItem('quality', q); mount(); },
  look,
  setLook: (next) => { localStorage.setItem('look', JSON.stringify({ ...look(), ...next })); galaxy?.setLook(next); galaxy?.reset(); },
  ships: () => camera.ships,
  setShips: (on) => camera.setShips(on),
  // За окном настроек должна быть видна сама сцена, а не рабочий экран.
  preview: (section: Section | null) => {
    // Галактика видна рядом с окном настроек целиком: панель скилла закрываем, иначе она сдвигает сцену под окно.
    if (section === 'view' && openNote) void showNote(null);
    document.body.classList.toggle('preview', section === 'view');
    if (section === 'view' && views.view.name !== 'galaxy') views.go({ name: 'galaxy' });
  },
});

document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  const note = target.closest<HTMLElement>('[data-note]');
  if (note) return void showNote(note.dataset.note!);
  const link = target.closest('a');
  if (!link) return;
  e.preventDefault();
  if (link.href.startsWith('https:')) void brain.openLink(link.href);
});

const VIEW_KEYS: Record<string, View> = { Digit1: { name: 'galaxy' }, Digit2: { name: 'agents' }, Digit3: { name: 'edits' }, Digit4: { name: 'commands' }, Digit5: { name: 'project' } };
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open], :popover-open')) return;
  if (e.ctrlKey || e.metaKey) {
    const view = VIEW_KEYS[e.code];
    const run = view && (view.name === 'galaxy' || project()) ? () => goto(view) : {
      KeyK: () => palette.open(),
      KeyJ: () => { panels.setChat(!panels.isChatOpen); (panels.isChatOpen ? $('input') : $('show-chat')).focus(); },
      KeyB: () => panels.toggleSide(),
      KeyN: () => (project() ? createThread() : createProject()),
      Comma: () => void settings.open(),
    }[e.code];
    if (run && !e.shiftKey && !e.altKey) { e.preventDefault(); run(); }
  } else if (e.key === 'Escape' && !e.defaultPrevented) {
    if (panels.closeOver()) return;
    if (openNote) closeNote();
  }
});

mount();
views.go({ name: 'galaxy' });
void initUpdates(notices);
world.load(await brain.projects(), await brain.agents(), await brain.approvals());
world.addSwarms((await Promise.all(world.projects.map((p) => brain.swarms(p.id).catch(() => [])))).flat());
const last = world.agents.get(localStorage.getItem('agent') ?? '');
if (last && !world.project(last.projectId)?.archived) await openAgent(last.id);
else settle();
void brain.proposals().then((list) => context.badges({ proposals: list.length }), () => {});
void countSkills();
if (localStorage.getItem('welcomed') !== 'yes') {
  // Проект «Личное» создан до выбора модели: отдаём ему то, что человек выбрал.
  if (await welcome(picker, baseInfo()) && picker.preferred.model) for (const p of world.projects) {
    const next = await setProjectModel(p, { coordinator: picker.preferred, worker: picker.preferred });
    world.setProject(next.project);
    if (next.coordinator) world.addAgents([next.coordinator]);
  }
}
$('input').focus();
