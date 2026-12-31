import type { Assessment, Candidate, Ecosystem, InstallPlan, InstallRecord, InstallTarget, PackDiff, PackEvent, PackInfo, RepoContents, RepoPreview } from '../../shared/packs';
import { renderMarkdown } from '../markdown';
import { act, brain, errorNode, h, icon, plural, when } from './dom';
import { blank, type Factory, head } from './views';

const SOURCES: Record<Ecosystem, string> = { github: 'GitHub', npm: 'npm', pypi: 'PyPI', crates: 'crates.io', mcp: 'реестр MCP', godot: 'Godot Asset Library' };
const KINDS = { skills: 'скиллы', mcp: 'MCP-серверы', plugin: 'плагин Godot', library: 'библиотека' };
const isRepo = (text: string) => /^(https?:\/\/)?(www\.)?github\.com\/[^/\s]+\/[^/\s]+/.test(text);
const size = (bytes: number) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} КБ` : `${(bytes / 1e6).toLocaleString('ru', { maximumFractionDigits: 1 })} МБ`);
const count = new Intl.NumberFormat('ru', { notation: 'compact' });
const date = (iso: string) => new Date(iso).toLocaleDateString('ru', { month: 'long', year: 'numeric' });

/** Библиотека Godot отдаёт номер вместо имени, а имя стоит в начале описания. */
function naming(c: Candidate): { title: string; text: string } {
  const cut = c.source === 'godot' && /^\d+$/.test(c.name) ? c.description.indexOf(': ') : -1;
  return cut > 0 ? { title: c.description.slice(0, cut), text: c.description.slice(cut + 2) } : { title: c.name, text: c.description };
}
/** Чем это ставится. undefined: только изучить репозиторий. */
function target(c: Candidate): InstallTarget | undefined {
  if (c.source === 'npm') return { stack: 'npm', name: c.name, version: c.version };
  if (c.source === 'pypi') return { stack: 'python', name: c.name, version: c.version };
  if (c.source === 'godot') return { stack: 'godot', name: c.name };
  if (c.source !== 'mcp') return undefined;
  const pack = c.requires?.match(/npm:(\S+)@([^@,\s]+)/);
  return pack ? { stack: 'mcp', name: pack[1], version: pack[2] } : !c.requires && c.url?.startsWith('https://') && c.url !== c.repo ? { stack: 'mcp', name: c.url } : undefined;
}
const facts = (c: Candidate) => [SOURCES[c.source], c.version && `версия ${c.version}`, c.license ?? 'лицензия не указана', c.updated && `обновлён: ${date(c.updated)}`, c.stars !== undefined && `звёзд: ${count.format(c.stars)}`, c.downloads !== undefined && `загрузок: ${count.format(c.downloads)}`].filter(Boolean).join(', ');
const list = (items: string[], mono = false) => h('ul', { class: `plain${mono ? ' path' : ''}` }, ...items.slice(0, 40).map((x) => h('li', {}, x)), items.length > 40 && h('li', { class: 'soft' }, `и ещё ${items.length - 40}`));
const pair = (name: string, value: Node | string) => [h('span', { class: 'soft' }, name), typeof value === 'string' ? h('span', {}, value) : value];

type Stage =
  | { at: 'home' } | { at: 'compare'; list: Assessment[] } | { at: 'preview'; repo: RepoPreview }
  | { at: 'plan'; plan: InstallPlan; stage?: Extract<PackEvent, { type: 'install' }>['stage']; message?: string | Node }
  | { at: 'pack'; pack: PackInfo; notes: Awaited<ReturnType<typeof brain.packNotes>>; update?: { preview: RepoPreview; diff: PackDiff } | null };

/** Поиск, изучение репозиториев и установка в папку проекта. Подтверждает установку окно приложения, а не эта страница. */
export const pluginsScreen: Factory = (el, context, view: { url?: string }) => {
  let stage: Stage = { at: 'home' }, busy: { text: string; id?: string } | undefined, search = 0;
  let query = view.url ?? '', where = '', results: { candidates: Candidate[]; failed: string[] } | undefined;
  let packs: PackInfo[] = [], history: InstallRecord[] = [];
  const chosen = new Set<Candidate>();
  const status = h('div', { class: 'state', role: 'status' });
  const say = (text: string | Node, cls = '') => { status.className = `state ${cls}`; status.replaceChildren(text); };
  const show = (next: Stage) => { stage = next; render(); el.querySelector('.scroll')?.scrollTo(0, 0); el.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true }); };
  const home = (text = 'К поиску') => act('back', text, () => { say(''); show({ at: 'home' }); });

  /** Долгое дело: видно, что идёт, ошибка остаётся на экране. */
  async function work<T>(text: string, job: () => Promise<T>, then: (value: T) => void): Promise<void> {
    const mine = ++search;
    busy = { text };
    say('');
    render();
    try {
      const value = await job();
      if (mine !== search) return;
      busy = undefined;
      then(value);
    } catch (e) {
      if (mine !== search) return;
      busy = undefined;
      say(errorNode(e), 'bad');
    }
    render();
  }
  async function draw(): Promise<void> {
    const p = context.project();
    [packs, history] = await Promise.all([brain.packs(), p?.folder ? brain.installs(p.id) : []]);
    render();
    if (view.url) { delete view.url; void find(); }
  }
  const preview = (url: string) => work('Скачиваю репозиторий и смотрю, что внутри', () => brain.previewPack(url), (repo) => show({ at: 'preview', repo }));
  async function find(): Promise<void> {
    const text = query.trim();
    if (!text) return;
    if (isRepo(text)) return preview(/^https?:/.test(text) ? text : `https://${text}`);
    const requestId = crypto.randomUUID();
    results = undefined;
    chosen.clear();
    const job = work('Ищу', () => brain.searchPlugins({ requestId, query: text, ...(where && { sources: [where as Ecosystem] }) }), (found) => { results = found; });
    if (busy) { busy.id = requestId; render(); }
    return job;
  }
  function plan(t: InstallTarget): void {
    const p = context.project();
    if (!p?.folder) { say('Ставить некуда: у проекта нет папки. Выберите её на экране «Проект».', 'bad'); return; }
    void work('Составляю план установки', () => brain.planInstall({ projectId: p.id, target: t }), (made) => show({ at: 'plan', plan: made }));
  }
  const openPack = async (pack: PackInfo) => { try { show({ at: 'pack', pack, notes: await brain.packNotes(pack.id) }); } catch (e) { say(errorNode(e), 'bad'); } };

  const loading = () => busy && h('div', { class: 'ask calm', role: 'status' }, h('span', { class: 'spin' }), h('p', {}, busy.text), busy.id && h('button', { type: 'button', on: { click: () => { void brain.cancelPlugins(busy!.id!); search++; busy = undefined; render(); } } }, 'Отменить'));
  const contents = (f: RepoContents) => [...(f.skills.length ? pair('Скиллы', list(f.skills)) : []), ...(f.mcp.length ? pair('MCP-серверы', list(f.mcp)) : []), ...(f.godot.length ? pair('Плагин Godot', list(f.godot, true)) : []), ...(f.packages.length ? pair('Пакеты', list(f.packages, true)) : []), ...(f.scripts.length ? pair('Скрипты', list(f.scripts, true)) : [])];
  const actions = (c: Candidate) => {
    const t = target(c), repo = c.repo && isRepo(c.repo) ? c.repo : undefined;
    return h('div', { class: 'row' }, t && act('list', 'План установки', () => plan(t)), repo && act('eye', 'Изучить репозиторий', () => void preview(repo)), (c.url ?? c.repo) && h('a', { href: c.url ?? c.repo }, 'Открыть страницу'));
  };

  function render(): void {
    const parts = stage.at === 'home' ? homeScreen() : stage.at === 'compare' ? compareScreen(stage.list) : stage.at === 'preview' ? previewScreen(stage.repo) : stage.at === 'plan' ? planScreen(stage) : packScreen(stage);
    const at = el.querySelector('.scroll')?.scrollTop ?? 0, focused = document.activeElement?.id;
    el.replaceChildren(...parts);
    el.querySelector('.scroll')!.scrollTop = at;
    if (focused?.startsWith('plugin-')) document.getElementById(focused)?.focus();
  }

  function homeScreen(): HTMLElement[] {
    const input = h('input', { id: 'plugin-query', type: 'search', value: query, maxLength: 200, autocomplete: 'off', spellcheck: false, placeholder: 'Что нужно или адрес на GitHub', 'aria-label': 'Что найти', on: { input: () => { query = input.value; } } });
    const from = h('select', { id: 'plugin-where', 'aria-label': 'Где искать', on: { change: () => { where = from.value; if (results) void find(); } } }, h('option', { value: '' }, 'Везде'), ...Object.entries(SOURCES).map(([id, title]) => h('option', { value: id, selected: id === where }, title)));
    const compare = h('button', { type: 'button', class: 'primary' }, 'Сравнить');
    const bar = h('div', { class: 'ask calm compare' }, h('span', {}), compare);
    const picked = () => {
      const n = chosen.size;
      bar.hidden = !n;
      compare.disabled = n < 2 || n > 4;
      bar.firstElementChild!.textContent = n < 2 ? 'Отметьте ещё хотя бы один' : n > 4 ? `Отмечено ${n}, сравнить можно до четырёх` : `Отмечено: ${n}`;
    };
    compare.addEventListener('click', () => void work('Проверяю уязвимости, лицензии и свежесть', () => brain.comparePlugins([...chosen]), (made) => show({ at: 'compare', list: made })));
    const card = (c: Candidate, i: number) => h('li', { class: 'card' },
      h('input', { id: `plugin-pick-${i}`, type: 'checkbox', checked: chosen.has(c), 'aria-label': `Сравнить: ${naming(c).title}`, on: { change: (e: Event) => { (e.target as HTMLInputElement).checked ? chosen.add(c) : chosen.delete(c); picked(); } } }),
      h('div', {}, h('h3', {}, naming(c).title), h('p', {}, naming(c).text), h('p', { class: 'soft' }, facts(c)),
        (c.archived || c.deprecated || c.installScripts) && h('div', { class: 'row' }, c.archived && h('span', { class: 'tag warn' }, 'в архиве'), c.deprecated && h('span', { class: 'tag bad' }, 'автор отозвал'), c.installScripts && h('span', { class: 'tag warn' }, 'запускает код при установке')), actions(c)));
    picked();
    return [
      head('Плагины и наборы', 'Приложение ищет и показывает план. Ставит только после вашего согласия.'),
      h('div', { class: 'scroll sheet wide' },
        h('section', {}, h('form', { class: 'finder', on: { submit: (e: Event) => { e.preventDefault(); void find(); } } }, input, from, h('button', { type: 'submit', class: 'primary', disabled: Boolean(busy) }, 'Найти')),
          h('p', { class: 'soft' }, 'Названия обычно на английском: «godot terrain» найдёт больше, чем «ландшафт для годо».'), status, loading()),
        results && h('section', {}, h('h2', {}, results.candidates.length ? `Нашлось: ${results.candidates.length}` : 'Ничего не нашлось'),
          !results.candidates.length && h('p', { class: 'soft' }, 'Попробуйте короче или на английском, либо вставьте адрес репозитория.'),
          results.failed.length > 0 && h('p', { class: 'state warn' }, `Не ответили: ${results.failed.map((f) => SOURCES[f.split(':')[0] as Ecosystem] ?? f).join(', ')}. Там могло быть что-то ещё.`),
          bar, h('ul', { class: 'cards' }, ...results.candidates.map(card))),
        packs.length > 0 && h('section', {}, h('h2', {}, 'Добавленные наборы'), h('ul', { class: 'lines' }, ...packs.map((p) => h('li', {}, h('button', { type: 'button', class: 'entry', on: { click: () => void openPack(p) } }, icon('folder'), h('span', {}, h('b', {}, p.name), h('small', {}, `${p.found.kinds.map((k) => KINDS[k]).join(', ') || 'код и документация'}. ${p.projects ? `Проекты: ${p.projects.map((id) => context.world.project(id)?.name ?? id).join(', ') || 'ни одного'}` : 'Во всех проектах'}`))), p.scriptsAllowed && h('span', { class: 'tag warn' }, 'скрипты разрешены'))))),
        history.length > 0 && h('section', {}, h('h2', {}, `Поставлено в «${context.project()?.name}»`), h('ul', { class: 'lines' }, ...history.map((r) => h('li', {}, h('div', { class: 'entry' }, icon('plug'), h('span', {}, h('b', {}, `${r.plan.name} ${r.plan.version}`), h('small', {}, `${when(r.at)}. Изменено: ${r.plan.changes.slice(0, 3).join(', ')}${r.plan.changes.length > 3 ? ` и ещё ${r.plan.changes.length - 3}` : ''}`))),
          act('undo', 'Откатить', () => void brain.rollbackInstall(r.id).then(draw, (e) => say(errorNode(e), 'bad'))))))),
        !results && !busy && !packs.length && !history.length && blank('plug', 'Пока ничего не добавлено', 'Вставьте адрес репозитория на GitHub, и приложение покажет, что внутри: скиллы, серверы, плагины. Агент тоже умеет искать: попросите его в чате.')),
    ];
  }

  function compareScreen(items: Assessment[]): HTMLElement[] {
    const row = (name: string, cell: (c: Assessment) => Node | string) => h('tr', {}, h('th', { scope: 'row' }, name), ...items.map((c) => h('td', {}, cell(c))));
    return [head('Сравнение', 'Проверено только что по открытым источникам', home('К найденному')), h('div', { class: 'scroll sheet wide' }, status, loading(), h('div', { class: 'table', tabIndex: 0, role: 'group', 'aria-label': 'Таблица сравнения' }, h('table', { class: 'versus' },
      h('thead', {}, h('tr', {}, h('td', {}), ...items.map((c) => h('th', { scope: 'col' }, naming(c).title)))),
      h('tbody', {},
        row('На что смотреть', (c) => (c.warnings.length ? h('ul', { class: 'plain warn' }, ...c.warnings.map((w) => h('li', {}, w))) : 'Замечаний нет')),
        row('Уязвимости', (c) => (!c.vulnerabilities ? 'Проверить не удалось' : c.vulnerabilities.length ? h('span', { class: 'bad' }, c.vulnerabilities.join(', ')) : 'Известных нет')),
        row('Лицензия', (c) => c.license ?? 'Не указана'), row('Обновлён', (c) => (c.updated ? date(c.updated) : 'Неизвестно')),
        row('Популярность', (c) => (c.stars !== undefined ? `звёзд: ${count.format(c.stars)}` : c.downloads !== undefined ? `загрузок: ${count.format(c.downloads)}` : 'Неизвестно')),
        row('Что требует', (c) => c.requires ?? 'Не указано'), row('Источник', (c) => SOURCES[c.source]), row('Описание', (c) => naming(c).text), row('', actions)))))];
  }

  function previewScreen(repo: RepoPreview): HTMLElement[] {
    const add = () => work('Добавляю набор', () => brain.addPack(repo.staged), (pack) => { packs = [...packs, pack]; say('Набор добавлен. Скиллы из него уже включены.', 'good'); void openPack(pack); });
    const skills = repo.found.skills.length;
    return [head(repo.name, h('a', { href: repo.url }, repo.url), home()), h('div', { class: 'scroll sheet wide' }, status, loading(),
      h('section', {}, h('h2', {}, 'Что внутри'), h('div', { class: 'pairs' }, ...pair('Лицензия', repo.license || 'Не найдена. Использовать чужой код без лицензии нельзя.'), ...pair('Объём', `${plural(repo.files, 'файл', 'файла', 'файлов')}, ${size(repo.size)}`), ...pair('Версия', h('span', { class: 'path' }, repo.commit.slice(0, 12))), ...contents(repo.found)),
        !repo.found.kinds.length && h('p', { class: 'soft' }, 'Скиллов, серверов и плагинов не нашлось. Набор всё равно пригодится: агенты смогут читать код и документацию.')),
      h('section', {}, h('h2', {}, 'Что будет, если добавить'), h('p', {}, `Файлы лягут в папку приложения, в проект ничего не попадёт.${skills ? ` Агенты сразу получат ${plural(skills, 'скилл', 'скилла', 'скиллов')}.` : ''} Скрипты из набора останутся запрещены.`),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'primary', disabled: Boolean(busy), on: { click: () => void add() } }, 'Добавить набор'),
          repo.found.godot.length > 0 && act('list', 'План установки в проект', () => plan({ stack: 'godot', name: repo.url })))))];
  }

  function planScreen(s: Extract<Stage, { at: 'plan' }>): HTMLElement[] {
    const { plan: p } = s, running = s.stage === 'asking' || s.stage === 'installing' || s.stage === 'collecting';
    const TEXT = { asking: 'Подтвердите установку в окне приложения', installing: 'Ставлю', collecting: 'Собираю документацию для агентов', done: `${p.name} установлен.`, refused: 'Вы отказались. В проекте ничего не изменилось.', failed: 'Установить не получилось.' };
    const start = async () => {
      s.stage = 'asking';
      render();
      try {
        const ok = await brain.runInstall(p.id);
        if (!ok) s.stage = 'refused';
        else s.stage = 'done';
      } catch (e) { s.stage = 'failed'; s.message = errorNode(e); }
      const project = context.project();
      if (project?.folder) history = await brain.installs(project.id);
      if (stage === s) render();
    };
    const part = (title: string, items: string[], lead = '') => (items.length ? [h('section', {}, h('h2', {}, title), lead && h('p', { class: 'state warn' }, lead), list(items, true))] : []);
    return [head(`План: ${p.name} ${p.version}`, h('span', { class: 'path' }, p.dir), home('К найденному')), h('div', { class: 'scroll sheet wide' },
      ...part('Выполнит чужой код', p.scripts, 'При установке запустятся программы автора пакета. Ставьте, только если доверяете ему.'),
      ...part('Что изменится в проекте', p.changes), ...part('Что скачается', p.downloads), ...part('Какие команды запустятся', p.commands),
      p.notes.length > 0 && h('section', {}, h('h2', {}, 'Учтите'), list(p.notes)), h('p', { class: 'soft path' }, `Контрольная сумма: ${p.hash}`)),
    h('footer', { class: 'foot' }, h('div', { class: `state ${s.stage === 'done' ? 'good' : s.stage === 'failed' ? 'bad' : ''}`, role: 'status' }, running && h('span', { class: 'spin' }), s.stage ? `${TEXT[s.stage]} ` : 'Пока ничего не изменено.', s.message),
      h('div', { class: 'row' }, s.stage === 'done' || s.stage === 'refused' || s.stage === 'failed' ? home('Готово') : [
        h('button', { type: 'button', disabled: running, on: { click: () => { void brain.cancelInstall(p.id); show({ at: 'home' }); } } }, 'Не ставить'),
        h('button', { type: 'button', class: 'primary', disabled: running, on: { click: () => void start() } }, 'Установить…')].reduce((box, b) => (box.append(b), box), h('div', { class: 'row' }))))];
  }

  function packScreen(s: Extract<Stage, { at: 'pack' }>): HTMLElement[] {
    const { pack: p } = s;
    const set = (next: PackInfo) => { packs = packs.map((x) => (x.id === next.id ? next : x)); s.pack = next; render(); };
    const guard = (job: Promise<PackInfo>) => void job.then(set, (e) => { say(errorNode(e), 'bad'); render(); });
    const projects = context.world.projects.filter((x) => !x.archived);
    const everywhere = h('input', { id: 'plugin-all', type: 'checkbox', checked: !p.projects, on: { change: () => guard(brain.setPackProjects({ id: p.id, projects: everywhere.checked ? null : projects.map((x) => x.id) })) } });
    const scripts = h('input', { id: 'plugin-scripts', type: 'checkbox', checked: p.scriptsAllowed, on: { change: () => guard(brain.allowPackScripts({ id: p.id, allow: scripts.checked })) } });
    const check = () => work('Проверяю обновление', () => brain.checkPack(p.id), (update) => { s.update = update; });
    const remove = () => { if (confirm(`Удалить набор «${p.name}»? Вместе с ним пропадут его скиллы и заметки. Поставленное в проекты останется.`)) void brain.removePack(p.id).then(async () => { packs = await brain.packs(); say('Набор удалён.'); show({ at: 'home' }); }, (e) => say(errorNode(e), 'bad')); };
    const diff = s.update?.diff;
    return [head(p.name, h('a', { href: p.url }, p.url), home('К плагинам'), h('button', { type: 'button', class: 'danger', on: { click: remove } }, 'Удалить набор')), h('div', { class: 'scroll sheet wide' }, status, loading(),
      h('section', {}, h('h2', {}, 'Что внутри'), h('div', { class: 'pairs' }, ...pair('Лицензия', p.found.license || 'Не найдена'), ...pair('Объём', `${plural(p.files, 'файл', 'файла', 'файлов')}, ${size(p.size)}`), ...contents(p.found))),
      h('section', {}, h('h2', {}, 'Обновление'), h('p', { class: 'soft' }, `Взята версия ${p.commit.slice(0, 12)}, ${when(p.updatedAt)}`),
        s.update === undefined ? h('div', { class: 'row' }, h('button', { type: 'button', disabled: Boolean(busy), on: { click: () => void check() } }, 'Проверить обновление')) : s.update === null ? h('p', { class: 'state good' }, 'У вас последняя версия.')
          : h('div', { class: 'fields' }, h('p', {}, `Новая версия ${s.update.preview.commit.slice(0, 12)}. Добавлено: ${diff!.added.length}, изменено: ${diff!.changed.length}, удалено: ${diff!.removed.length}.`),
            h('details', {}, h('summary', {}, 'Какие файлы'), list([...diff!.changed.map((f) => `~ ${f}`), ...diff!.added.map((f) => `+ ${f}`), ...diff!.removed.map((f) => `− ${f}`)], true)),
            diff!.staleNotes.length > 0 && h('p', { class: 'state warn' }, `Устареют заметки: ${diff!.staleNotes.join(', ')}. Агенту придётся их перечитать.`),
            h('div', { class: 'row' }, h('button', { type: 'button', class: 'primary', disabled: Boolean(busy), on: { click: () => void work('Обновляю', () => brain.updatePack({ id: p.id, staged: s.update!.preview.staged }), (next) => { delete s.update; say('Набор обновлён.', 'good'); set(next); }) } }, 'Обновить набор')))),
      h('section', {}, h('h2', {}, 'Кому доступен'), h('label', { class: 'check' }, everywhere, 'Всем проектам'),
        p.projects && h('div', { class: 'fields' }, ...projects.map((x) => h('label', { class: 'check' }, h('input', { id: `plugin-for-${x.id}`, type: 'checkbox', checked: p.projects!.includes(x.id), on: { change: (e: Event) => guard(brain.setPackProjects({ id: p.id, projects: (e.target as HTMLInputElement).checked ? [...p.projects!, x.id] : p.projects!.filter((i) => i !== x.id) })) } }), x.name)))),
      p.found.scripts.length > 0 && h('section', {}, h('h2', {}, 'Скрипты'), h('label', { class: 'check' }, scripts, 'Разрешить агентам запускать скрипты из набора'), h('p', { class: 'soft' }, 'Это чужие программы, они работают с вашими правами.')),
      s.notes.length > 0 && h('section', {}, h('h2', {}, 'Что агенты о нём записали'), ...s.notes.map((n) => h('details', {}, h('summary', {}, n.title, n.stale && h('span', { class: 'tag warn' }, 'устарела')), h('div', { class: 'markdown' }, renderMarkdown(n.markdown))))))];
  }

  return {
    draw, switched: () => void draw(),
    leave: () => { if (busy?.id) void brain.cancelPlugins(busy.id); search++; return true; },
    pack(e) {
      if (e.type === 'install' && stage.at === 'plan' && stage.plan.id === e.planId) { stage.stage = e.stage; stage.message = e.message && errorNode(e.message); render(); }
      if (e.type === 'changed' && e.what !== 'skills' && stage.at === 'home' && !busy) void draw();
    },
  };
};
