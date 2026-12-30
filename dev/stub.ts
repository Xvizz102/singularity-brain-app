/**
 * Заглушка главного процесса для разработки интерфейса в обычном браузере: node dev/preview.mjs.
 * В сборку приложения не попадает. Типы те же, что у preload, поэтому расхождение ловит tsc.
 */
import type { ComputerAction, ComputerState, ComputerUndo } from '../src/shared/computer';
import type { Api, Settings } from '../src/preload';
import type { Agent, AgentEvent, AgentInfo, Approval, FileEdit, Project, Swarm } from '../src/shared/agents';
import type { KnowledgeEvent, NoteDoc, NoteProposal, NoteVersion } from '../src/shared/knowledge-ipc';
import type { Assessment, Candidate, InstallPlan, InstallRecord, PackEvent, PackInfo, SkillDetail } from '../src/shared/packs';
import type { ToolStep } from '../src/shared/types';
import { categories, docs, graph } from './skills';

const mode = new URLSearchParams(location.search).get('stub') ?? 'busy';
const now = Date.now(), MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const copy = <T>(x: T): T => structuredClone(x);
const uid = () => crypto.randomUUID();
const model = { provider: 'claude-code' as const, model: 'opus' }, worker = { provider: 'claude-code' as const, model: 'sonnet', effort: 'medium' as const };

const project = (id: string, name: string, more: Partial<Project> = {}): Project => ({
  id, name, instructions: '', memory: '', defaults: { coordinator: model, worker }, mcpServers: [], permission: 'ask', createdAt: now - 9 * DAY, ...more,
});
let projects = [
  project('cafe', 'Сайт кофейни', {
    folder: 'D:\\Проекты\\coffee-site', permission: 'edits', tokenLimit: 3_000_000, mcpServers: ['github'],
    instructions: 'Сайт на Astro, без тяжёлых библиотек. Пиши по-русски. Цвета и отступы бери только из tokens.css.',
    memory: 'Хостинг: Cloudflare Pages.\nФото лежат в public/photos, новые сжимать до 200 КБ.\nВладелец просил не трогать страницу «О нас».',
  }),
  project('godot', 'Порт игры на Godot', { folder: 'D:\\Проекты\\deep-miner' }),
  project('own', 'Личное'),
  project('old', 'Лендинг 2025', { archived: true }),
];
const agent = (id: string, projectId: string, role: Agent['role'], title: string, state: Agent['state'], ago: number, more: Partial<Agent> = {}): Agent => ({
  id, projectId, role, title, state, model: role === 'coordinator' ? model : worker, permission: 'ask', messages: [], usage: { input: 0, output: 0 }, createdAt: now - ago - HOUR, updatedAt: now - ago, ...more,
});
const step = (name: string, detail: string, more: Partial<ToolStep> = {}): ToolStep => ({ name, detail, state: 'ok', ids: [], ...more });
let agents: Agent[] = [
  agent('cafe-c', 'cafe', 'coordinator', 'Координатор', 'idle', 4 * MIN, { usage: { input: 412_000, output: 38_000 }, messages: [
    { role: 'user', content: 'Сделай страницу меню: карточки напитков, фильтр по категориям, и чтобы на телефоне было удобно. И проверь доступность всего сайта.' },
    { role: 'assistant', model: 'claude-code/opus', steps: [step('route', 'карточка товара', { ids: ['shared/spacing-scale', 'shared/alignment-grid'] }), step('read_skill', 'commercial/checkout-form', { ids: ['commercial/checkout-form#steps'] }), step('spawn_thread', 'Собрать страницу меню'), step('spawn_thread', 'Проверить доступность сайта')],
      content: 'Разделил на два треда, они уже работают.\n\n- **Собрать страницу меню**: карточки, фильтр, вид на телефоне. Отступы берёт из шкалы, см. [shared/spacing-scale].\n- **Проверить доступность сайта**: контраст, клавиатура, подписи полей.\n\nСтраницу «О нас» не трогаю, как записано в памяти.' },
    { role: 'user', from: 'cafe-t3', content: 'Фото сжаты: 14 файлов, было 11,2 МБ, стало 1,9 МБ. Размеры прописаны, сдвигов при загрузке нет.' },
    { role: 'assistant', model: 'claude-code/opus', content: 'Фото готовы: стали в шесть раз легче, страница больше не дёргается при загрузке. Меню и проверка доступности ещё идут.' },
  ] }),
  agent('cafe-t1', 'cafe', 'thread', 'Собрать страницу меню', 'working', 3 * MIN, { parentId: 'cafe-c', usage: { input: 655_000, output: 51_000 }, messages: [
    { role: 'user', from: 'cafe-c', content: 'Собери страницу меню: карточки напитков, фильтр по категориям, удобный вид на телефоне. Отступы и цвета из tokens.css.' },
    { role: 'assistant', model: 'claude-code/sonnet', steps: [step('list_files', 'src/pages'), step('read_file', 'src/styles/tokens.css'), step('read_skill', 'shared/spacing-scale', { ids: ['shared/spacing-scale'] }), step('write_file', 'src/pages/menu.astro'), step('edit_file', 'src/styles/card.css'), step('run_command', 'npm run build', { state: 'fail', exitCode: 1, output: 'src/pages/menu.astro:14:22\n  error  Property "price" does not exist on type "Drink"\n\n✖ 1 error' }), step('edit_file', 'src/data/drinks.ts'), step('run_command', 'npm run build', { exitCode: 0, output: '> astro build\n\n✓ 9 page(s) built in 1.84s\n✓ Complete!' })],
      content: 'Страница собрана, сборка проходит. Дальше фильтр: отдал его субагенту, сам проверяю вид на узком экране.' },
  ] }),
  agent('cafe-s1', 'cafe', 'subagent', 'Написать фильтр по категориям', 'working', 2 * MIN, { parentId: 'cafe-t1', usage: { input: 88_000, output: 9_400 }, messages: [{ role: 'user', from: 'cafe-t1', content: 'Сделай фильтр карточек по категории без перезагрузки. Выбор храни в адресе страницы.' }] }),
  agent('cafe-s2', 'cafe', 'subagent', 'Проверить меню на ширине 360', 'done', MIN, { parentId: 'cafe-t1', usage: { input: 61_000, output: 4_100 }, messages: [{ role: 'user', from: 'cafe-t1', content: 'Открой страницу на ширине 360 и опиши, что ломается.' }, { role: 'assistant', content: 'Ничего не вылезает. Цена в карточке «Раф» переносится на вторую строку, это терпимо.' }] }),
  agent('cafe-s3', 'cafe', 'subagent', 'Проверить сборку и результат', 'working', MIN, { parentId: 'cafe-t1', usage: { input: 24_000, output: 1_900 }, messages: [{ role: 'user', from: 'cafe-t1', content: 'Собери сайт и сверь результат с задачей.' }] }),
  agent('cafe-t2', 'cafe', 'thread', 'Проверить доступность сайта', 'needs_you', 6 * MIN, { parentId: 'cafe-c', usage: { input: 240_000, output: 17_000 }, messages: [
    { role: 'user', from: 'cafe-c', content: 'Проверь доступность всего сайта и исправь найденное.' },
    { role: 'assistant', model: 'claude-code/sonnet', steps: [step('read_skill', 'shared/contrast-check', { ids: ['shared/contrast-check'] }), step('read_file', 'src/layouts/Base.astro'), step('edit_file', 'src/layouts/Base.astro')], content: 'Нашёл три места: серый текст в подвале, поле подписки без подписи и пропавшая рамка фокуса. Первые два исправил. Чтобы проверить остальное, нужно прогнать тест.' },
  ] }),
  agent('cafe-t3', 'cafe', 'thread', 'Сжать фотографии для главной', 'done', 22 * MIN, { parentId: 'cafe-c', usage: { input: 120_000, output: 6_000 }, messages: [{ role: 'user', content: 'Сожми фото' }, { role: 'assistant', content: 'Фото сжаты.' }] }),
  ...['Подключить шрифт с кириллицей', 'Настроить выкладку на Cloudflare', 'Сделать подвал с картой', 'Исправить меню на айфоне', 'Собрать главную', 'Завести проект на Astro', 'Выбрать палитру'].map((title, i) => agent(`cafe-o${i}`, 'cafe', 'thread', title, i === 3 ? 'stopped' : 'done', (i + 1) * DAY, { parentId: 'cafe-c', usage: { input: 40_000 * (i + 1), output: 3000 } })),
  agent('godot-c', 'godot', 'coordinator', 'Координатор', 'idle', 2 * HOUR, { usage: { input: 98_000, output: 11_000 } }),
  agent('godot-t1', 'godot', 'thread', 'Выбрать движок воксельного ландшафта', 'needs_you', 14 * MIN, { parentId: 'godot-c', usage: { input: 77_000, output: 6000 }, messages: [{ role: 'user', content: 'Найди, на чём сделать копаемый мир' }, { role: 'assistant', model: 'claude-code/sonnet', content: 'Подходят два плагина: **Voxel Tools** умеет копать на лету, **Terrain3D** быстрее рисует, но рельеф в игре не меняет.\n\nМир должен меняться во время игры или только в редакторе?' }] }),
  agent('godot-t2', 'godot', 'thread', 'Подключить Jolt Physics', 'failed', 50 * MIN, { parentId: 'godot-c', usage: { input: 31_000, output: 2000 }, messages: [{ role: 'user', content: 'Подключи Jolt' }] }),
  agent('own-c', 'own', 'coordinator', 'Координатор', 'idle', 3 * DAY),
  agent('own-t1', 'own', 'thread', 'Какие отступы взять в карточке товара?', 'idle', 3 * DAY, { messages: [{ role: 'user', content: 'Какие отступы взять в карточке товара?' }, { role: 'assistant', model: 'claude-code/haiku', content: 'Все отступы из одной шкалы: [shared/spacing-scale].' }] }),
  agent('old-c', 'old', 'coordinator', 'Координатор', 'idle', 90 * DAY),
];
let approvals: Approval[] = [{ id: 'ap1', agentId: 'cafe-t2', tool: 'run_command', summary: 'Выполнить команду: npx playwright test a11y', detail: 'npx playwright test a11y' }];
const edit = (id: string, agentId: string, path: string, ago: number, before: string | null, after: string): FileEdit => ({ id, projectId: 'cafe', agentId, path, before, after, createdAt: now - ago });
const CARD = `.card {\n  display: grid;\n  gap: 13px;\n  padding: 18px 15px;\n  border-radius: 9px;\n  background: #fff;\n}\n\n.card h3 {\n  font-size: 19px;\n  margin: 0 0 7px;\n}\n\n.card .price {\n  color: #999;\n}\n`;
let edits: FileEdit[] = [
  edit('e1', 'cafe-t1', 'src/styles/card.css', 3 * MIN, CARD, CARD.replace('gap: 13px', 'gap: var(--space-3)').replace('padding: 18px 15px', 'padding: var(--space-4)').replace('margin: 0 0 7px', 'margin: 0 0 var(--space-2)').replace('color: #999', 'color: var(--ink-soft)')),
  edit('e2', 'cafe-t2', 'src/layouts/Base.astro', 7 * MIN, '<footer>\n  <form>\n    <input type="email" placeholder="Почта">\n    <button>Подписаться</button>\n  </form>\n</footer>\n', '<footer>\n  <form>\n    <label for="mail">Почта</label>\n    <input id="mail" type="email" autocomplete="email">\n    <button>Подписаться</button>\n  </form>\n</footer>\n'),
  edit('e3', 'cafe-t1', 'src/pages/menu.astro', 9 * MIN, null, '---\nimport Card from \'../components/Card.astro\';\nimport { drinks } from \'../data/drinks\';\n---\n<main>\n  <h1>Меню</h1>\n  {drinks.map((d) => <Card {...d} />)}\n</main>\n'),
  { ...edit('e4', 'cafe-t1', 'src/data/drinks.ts', 12 * MIN, 'export interface Drink { name: string }\n', 'export interface Drink { name: string; price: number }\n'), reverted: true },
];
if (mode === 'many') for (let i = 0; i < 400; i++) agents.push(agent(`m${i}`, 'cafe', 'thread', `Задача номер ${i}: длинное название, которое не влезает в строку`, i < 60 ? 'working' : 'done', i * MIN, { parentId: agents[0].id }));
if (mode === 'empty') { projects = []; agents = []; approvals = []; edits = []; }

// --- База ---
const doc = (id: string): NoteDoc | null => { const d = docs.get(id); return d ? copy(d) : null; };
const versions = new Map<string, NoteVersion[]>();
const removed = new Map<string, NoteDoc>();
if (mode === 'empty') docs.clear();
else {
  const d = docs.get('shared/spacing-scale')!, original = d.text;
  Object.assign(d, { origin: 'edited', original, text: original.replace('24, 32, 48.', '24, 32, 48, 64.'), issues: [{ level: 'warn', text: 'В теле 640 токенов, а нужно от 800. Добавьте пример или развилки.' }] });
  versions.set(d.id, [{ versionId: 'v2', at: now - HOUR, title: d.title, action: 'save', text: d.text }, { versionId: 'v1', at: now - 2 * DAY, title: d.title, action: 'save', text: original }]);
  const hidden = docs.get('commercial/blog-article')!;
  removed.set(hidden.id, hidden);
  docs.delete(hidden.id);
}
/** Разбирает правку так же грубо, как показывает: заголовки и куски под ними. */
function saved(id: string, text: string, old?: NoteDoc): NoteDoc {
  const name = /^name:\s*(.+)$/m.exec(text)?.[1] ?? id, category = id.split('/')[0];
  const parts = text.replace(/^---[\s\S]*?\n---\n/, '').split(/^## /m).slice(1).map((p) => { const [title, ...body] = p.split('\n'); return { id: `${id}#${title.toLowerCase().replace(/\W+/g, '-')}`, title, body: body.join('\n').trim(), tokens: Math.round(p.length / 4) }; });
  return { id, category, name, title: old?.title ?? name, description: /^description:\s*(.+)$/m.exec(text)?.[1] ?? '', inputs: [], sources: old?.sources ?? [], tokens: Math.round(text.length / 4), sections: parts, references: [], links: old?.links ?? [], backlinks: old?.backlinks ?? [], text, origin: old && old.origin !== 'own' ? 'edited' : 'own', original: old?.original ?? (old && old.origin === 'builtin' ? old.text : undefined), baseChanged: false, issues: text.length < 3200 ? [{ level: 'warn', text: `В теле ${Math.round(text.length / 4)} токенов, а нужно от 800.` }] : [] };
}
let proposals: NoteProposal[] = mode === 'empty' ? [] : [
  { id: 'p1', createdAt: now - 8 * MIN, agentId: 'cafe-t2', type: 'new', noteId: 'shared/skip-link', reason: 'В проекте дважды забыли ссылку «к содержанию», скилла об этом в базе нет.', text: '---\nname: skip-link\ndescription: Adds a link that jumps over the menu. Use when a page has more than five links before the content.\nbranch: shared\n---\n\n## Use when\n- The header repeats on every page.\n\n## Steps\n1. Put the link first in `body`.\n2. Hide it until it gets focus.\n3. Point it to `main` with `tabindex="-1"`.\n\n## Done when\n- [ ] The first Tab shows the link.\n' },
  { id: 'p2', createdAt: now - HOUR, agentId: 'cafe-t1', type: 'edit', noteId: 'shared/alignment-grid', reason: 'На телефоне две колонки ломают числа, добавил развилку.', text: docs.get('shared/alignment-grid')!.text.replace('| Narrow the column |', '| Narrow the column |\n| The screen is under 400 px | Put numbers under their labels |') },
];

// --- Рой ---
const computer: ComputerState = { enabled: mode !== 'empty', grants: mode === 'empty' ? [] : [{ root: 'D:\\Фото\\Кофейня', write: false }, { root: 'C:\\Users\\boss\\Documents\\Меню', write: true }] };
const computerLog: ComputerAction[] = mode === 'empty' ? [] : ([['computer_list', 'D:\\Фото\\Кофейня', 'done'], ['computer_read', 'C:\\Users\\boss\\Documents\\Меню\\цены.csv', 'done'], ['computer_screenshot', '', 'denied'], ['computer_write', 'C:\\Users\\boss\\Documents\\Меню\\цены.csv', 'done'], ['computer_open', 'https://example.com', 'failed']] as const)
  .map(([tool, target, result], i) => ({ id: `ca${i}`, at: Date.now() - (6 - i) * 60_000, projectId: 'p', agentId: 'x', tool, target, result }));
const computerUndos: ComputerUndo[] = mode === 'empty' ? [] : [{ id: 'cu1', at: Date.now() - 180_000, kind: 'write', path: 'C:\\Users\\boss\\Documents\\Меню\\цены.csv' }];
const swarms: Swarm[] = mode === 'empty' ? [] : [{
  id: 'sw1', projectId: 'cafe', leadId: 'cafe-t1', layout: 'hierarchy', size: 3, tokenLimit: 600_000, usage: { input: 214_000, output: 21_000 }, state: 'running',
  members: [
    { agentId: 'cafe-s1', role: 'Фильтр', task: 'Сделать фильтр карточек по категории без перезагрузки', files: ['src/scripts/filter.ts', 'src/pages/menu.astro'] },
    { agentId: 'cafe-s2', role: 'Вид на телефоне', task: 'Проверить меню на ширине 360 и поправить стили', files: ['src/styles/card.css'] },
    { agentId: 'cafe-s3', role: 'Проверяющий', task: 'Собрать сайт и сверить результат с задачей', files: [] },
  ],
  board: [
    { id: 'b1', at: now - 6 * MIN, agentId: 'cafe-t1', key: 'адреса', text: 'Категория хранится в адресе: ?type=coffee. Других параметров не добавлять.' },
    { id: 'b2', at: now - 2 * MIN, agentId: 'cafe-s2', key: 'карточка', text: 'На ширине 360 цена переносится под название. Высоту карточки не задавать.' },
  ],
}];

// --- Скиллы и плагины ---
const skill = (id: string, name: string, description: string, more: Partial<SkillDetail['skill']> = {}, body = `# ${name}\n\n${description}\n`): SkillDetail => ({
  skill: { id, name, description, origin: 'own', version: 1, state: 'active', stats: { used: 0, helped: 0, failed: 0 }, tainted: false, versions: [1], ...more }, bodies: [{ version: 1, description, body }],
});
let skills: SkillDetail[] = mode === 'empty' ? [] : [
  { skill: { id: 'sk1', name: 'compress-photos', description: 'Сжать фотографии сайта и прописать размеры. Когда просят ускорить страницу или облегчить картинки.', origin: 'own', version: 2, state: 'active', stats: { used: 9, helped: 8, failed: 1 }, tainted: false, versions: [1, 2, 3], pending: { version: 3, reason: 'Прошлый раз прозрачные PNG стали чёрными. Теперь такие файлы уходят в WebP.' }, comparison: { before: [true, true, false], after: [true, true, true], better: true } },
    bodies: [{ version: 1, description: 'Сжать фотографии сайта.', body: '# Сжатие фото\n\n1. Найди картинки тяжелее 200 КБ.\n2. Пересохрани в JPEG, качество 80.\n' }, { version: 2, description: 'Сжать фотографии сайта и прописать размеры.', body: '# Сжатие фото\n\n1. Найди картинки тяжелее 200 КБ.\n2. Пересохрани в JPEG, качество 80.\n3. Пропиши width и height.\n' }, { version: 3, description: 'Сжать фотографии сайта и прописать размеры.', body: '# Сжатие фото\n\n1. Найди картинки тяжелее 200 КБ.\n2. Есть прозрачность: сохрани в WebP. Нет: в JPEG, качество 80.\n3. Пропиши width и height.\n4. Сравни вид до и после на белом и на тёмном фоне.\n' }] },
  skill('sk2', 'astro-page', 'Собрать новую страницу на Astro по готовым компонентам.', { state: 'draft' }),
  skill('sk3', 'godot-voxel-setup', 'Подключить Voxel Tools к проекту Godot 4 и собрать первый мир.', { origin: 'import', packId: 'pk1', tainted: true, stats: { used: 2, helped: 2, failed: 0 } }),
  skill('sk4', 'release-notes', 'Написать список изменений по коммитам.', { state: 'off', origin: 'builtin', stats: { used: 4, helped: 2, failed: 2 } }),
];
let packs: PackInfo[] = mode === 'empty' ? [] : [
  { id: 'pk1', name: 'godot_voxel', url: 'https://github.com/Zylann/godot_voxel', commit: 'a41c9e27d0b5', size: 18_400_000, files: 1240, found: { license: 'MIT', kinds: ['plugin', 'library'], skills: [], mcp: [], godot: ['addons/zylann.voxel'], scripts: ['SConstruct'], packages: [] }, projects: ['godot'], scriptsAllowed: false, updatedAt: now - 5 * DAY },
  { id: 'pk2', name: 'web-skills', url: 'https://github.com/example/web-skills', commit: '77be01d3c9aa', size: 240_000, files: 31, found: { license: 'Apache-2.0', kinds: ['skills'], skills: ['page-audit', 'image-budget', 'form-check'], mcp: [], godot: [], scripts: [], packages: [] }, projects: null, scriptsAllowed: false, updatedAt: now - 20 * DAY },
];
const CANDIDATES: Assessment[] = [
  { source: 'godot', name: 'Voxel Tools', version: '1.5', description: 'Воксельный ландшафт, который можно копать и строить во время игры.', repo: 'https://github.com/Zylann/godot_voxel', license: 'MIT', updated: '2026-12-11', stars: 3400, requires: 'Godot 4.4', vulnerabilities: [], warnings: ['Нужна сборка движка с модулем или GDExtension'] },
  { source: 'godot', name: 'Terrain3D', version: '1.0.1', description: 'Быстрый ландшафт из карты высот с редактором и уровнями детализации.', repo: 'https://github.com/TokisanGames/Terrain3D', license: 'MIT', updated: '2026-11-28', stars: 3900, requires: 'Godot 4.3', vulnerabilities: [], warnings: ['Рельеф нельзя менять во время игры'] },
  { source: 'github', name: 'marching-cubes-demo', description: 'Учебный пример ландшафта на шагающих кубах.', repo: 'https://github.com/example/marching', updated: '2023-02-03', stars: 120, archived: true, warnings: ['Лицензия не указана', 'Репозиторий в архиве', 'Уязвимости проверить не удалось'] },
];
let installs: InstallRecord[] = [];
const plans = new Map<string, InstallPlan>();

// --- События ---
const listeners = { agent: [] as ((e: AgentEvent) => void)[], knowledge: [] as ((e: KnowledgeEvent) => void)[], pack: [] as ((e: PackEvent) => void)[] };
const emit = (e: AgentEvent) => { for (const f of listeners.agent) f(copy(e)); };
const changed = (ids: string[]) => { for (const f of listeners.knowledge) f({ noteIds: ids, proposals: proposals.length }); };
const packEvent = (e: PackEvent) => { for (const f of listeners.pack) f(e); };
const find = (id: string) => agents.find((a) => a.id === id)!;
const info = ({ messages: _m, ...rest }: Agent): AgentInfo => copy(rest);
const put = (id: string, state: Agent['state']) => { const a = find(id); a.state = state; a.updatedAt = Date.now(); emit({ type: 'agent', agent: info(a) }); };

/** Ответ любого агента: думает, читает скиллы, пишет текст. */
async function answer(id: string, text: string): Promise<void> {
  put(id, 'working');
  const steps: ToolStep[] = [], ids = [...docs.keys()].filter((_, i) => (i * 7 + id.length) % 11 === 0).slice(0, 3);
  const alive = () => find(id)?.state === 'working';
  for (const [name, detail, found] of [['route', text.slice(0, 40), ids], ['read_skill', ids[0], [ids[0]]]] as const) {
    if (!alive()) return;
    const s = step(name, detail, { state: 'run' }), index = steps.push(s) - 1;
    emit({ type: 'tool', agentId: id, index, step: s });
    await wait(700);
    s.state = 'ok'; s.ids = [...found];
    emit({ type: 'read', agentId: id, ids: [...found] });
    emit({ type: 'tool', agentId: id, index, step: s });
  }
  const reply = `Взял скилл [${ids[0]}] и готов начать. Разобью работу на шаги и покажу первый результат.`;
  for (const word of reply.split(/(?<= )/)) { if (!alive()) return; emit({ type: 'text', agentId: id, delta: word }); await wait(30); }
  find(id).messages.push({ role: 'assistant', content: reply, steps, model: 'claude-code/sonnet' });
  put(id, find(id).role === 'coordinator' ? 'idle' : 'done');
}
async function hive(leadId: string, task: string, size: number, layout: Swarm['layout'], tokenLimit = 400_000): Promise<void> {
  const lead = find(leadId), made = Array.from({ length: size + 1 }, (_, i) => agent(uid(), lead.projectId, 'subagent', i === size ? 'Проверяющий' : `Часть ${i + 1}: ${task.slice(0, 30)}`, 'working', 0, { parentId: leadId }));
  agents.push(...made);
  for (const a of made) emit({ type: 'agent', agent: info(a) });
  const swarm: Swarm = { id: uid(), projectId: lead.projectId, leadId, layout, size, tokenLimit, usage: { input: 0, output: 0 }, state: 'running', board: [], members: made.map((a, i) => ({ agentId: a.id, role: i === size ? 'Проверяющий' : `Исполнитель ${i + 1}`, task: a.title, files: i === size ? [] : [`src/part-${i + 1}.ts`] })) };
  swarms.push(swarm);
  emit({ type: 'swarm', swarm });
  for (const a of made) { await wait(400); emit({ type: 'signal', from: leadId, to: a.id }); }
}
/** Фоновая жизнь работающих агентов. */
if (mode === 'busy') void (async () => {
  await wait(600);
  const life: [string, ToolStep][] = [
    ['cafe-t1', step('read_file', 'src/components/Card.astro')], ['cafe-s1', step('read_skill', 'shared/alignment-grid', { ids: ['shared/alignment-grid'] })],
    ['cafe-t1', step('edit_file', 'src/styles/card.css')], ['cafe-s1', step('search_files', 'data-category')],
    ['cafe-t1', step('run_command', 'npm run build -- --verbose')], ['cafe-s1', step('write_file', 'src/scripts/filter.ts')],
  ];
  const at: Record<string, number> = {};
  for (const [id, s] of life) {
    const index = (at[id] = (at[id] ?? -1) + 1);
    const last = life.findLast(([x]) => x === id)![1] === s;
    emit({ type: 'tool', agentId: id, index, step: { ...s, state: 'run' } });
    if (s.ids.length) emit({ type: 'read', agentId: id, ids: s.ids });
    await wait(120);
    if (!last) emit({ type: 'tool', agentId: id, index, step: s });
  }
  emit({ type: 'text', agentId: 'cafe-t1', delta: 'Карточки теперь берут отступы из шкалы. Проверяю сборку, потом посмотрю на вид с телефона.' });
  emit({ type: 'question', agentId: 'godot-t1', question: 'Мир копает игрок или он только для вида? От этого зависит, какой плагин брать.' });
  emit({ type: 'read', agentId: 'cafe-t1', ids: ['shared/spacing-scale#steps', 'shared/spacing-scale#example'] });
  emit({ type: 'error', agentId: 'godot-t2', kind: 'limit', message: 'Лимит запросов исчерпан' });
})();

const settings: Settings = { keys: { anthropic: true, openai: false, gemini: false, openrouter: false }, persistentKeys: true, allowExternalScripts: false, mcpServers: mode === 'empty' ? [] : [{ name: 'github', transport: 'stdio', command: 'npx', args: [], allowed: [], tools: 26 }, { name: 'browser', transport: 'stdio', command: 'npx', args: [], allowed: [], tools: 0, error: 'программа не найдена' }] };
const update = { version: '0.2.0', auto: true, status: 'current' as const, busy: false };
const getSkill = (id: string) => skills.find((s) => s.skill.id === id)!;
const touch = (id: string, patch: Partial<SkillDetail['skill']>) => { Object.assign(getSkill(id).skill, patch); packEvent({ type: 'changed', what: 'skills' }); return copy(getSkill(id).skill); };

const api: Api = {
  graph: async () => ({ graph: graph(), errors: [] }), reload: async () => ({ graph: graph(), errors: [] }), chooseKnowledge: async () => null,
  note: async () => null,
  search: async (q) => { const words = q.toLowerCase().split(/\s+/); return [...docs.values()].filter((d) => words.every((w) => d.text.toLowerCase().includes(w) || d.title.toLowerCase().includes(w))).sort((a, b) => Number(b.title.toLowerCase().includes(words[0])) - Number(a.title.toLowerCase().includes(words[0]))).slice(0, 12).map((d) => ({ id: d.id, title: d.title, category: d.category, kind: 'skill' as const, snippet: d.description })); },
  projects: async () => copy(projects),
  createProject: async ({ name }) => { const p = project(uid(), name); projects.push(p); agents.push(agent(uid(), p.id, 'coordinator', 'Координатор', 'idle', 0)); return copy(p); },
  updateProject: async ({ id, patch }) => { const p = projects.find((x) => x.id === id)!; Object.assign(p, patch); return copy(p); },
  deleteProject: async (id) => { projects = projects.filter((p) => p.id !== id); },
  chooseFolder: async ({ id, clear }) => { const p = projects.find((x) => x.id === id)!; if (clear) delete p.folder; else p.folder = 'D:\\Проекты\\новый'; return copy(p); },
  agents: async (id) => agents.filter((a) => !id || a.projectId === id).map(info),
  approvals: async () => copy(approvals),
  openAgent: async (id) => copy(find(id) ?? null),
  newThread: async ({ projectId, title }) => { const a = agent(uid(), projectId, 'thread', title, 'idle', 0); agents.push(a); emit({ type: 'agent', agent: info(a) }); return info(a); },
  sendTo: async ({ agentId, text, swarm }) => { if (swarm?.on) void hive(agentId, text, swarm.size, swarm.layout, swarm.tokenLimit); find(agentId).messages.push({ role: 'user', content: text }); if (find(agentId).state !== 'working') void answer(agentId, text); },
  setModel: async ({ agentId, model: m }) => { find(agentId).model = m; return info(find(agentId)); },
  resumeAgent: async (id) => void answer(id, 'Продолжай'),
  swarms: async (id) => copy(swarms.filter((x) => x.projectId === id)),
  stopSwarm: async (id) => { const x = swarms.find((y) => y.id === id)!; x.state = 'stopped'; for (const m of x.members) if (['working', 'needs_you'].includes(find(m.agentId).state)) put(m.agentId, 'stopped'); emit({ type: 'swarm', swarm: x }); },
  stopAgent: async (id) => { for (const a of agents) if ((a.id === id || a.parentId === id) && (a.state === 'working' || a.state === 'needs_you')) put(a.id, 'stopped'); },
  stopAll: async () => { for (const a of agents) if (a.state === 'working' || a.state === 'needs_you') put(a.id, 'stopped'); },
  deleteAgent: async (id) => { agents = agents.filter((a) => a.id !== id && a.parentId !== id); },
  edits: async (id) => copy(edits.filter((e) => e.projectId === id)),
  computer: async () => copy(computer),
  setComputer: async ({ on }) => { computer.enabled = on; return copy(computer); },
  revokeComputer: async ({ root }) => { computer.grants = computer.grants.filter((g) => g.root !== root); return copy(computer); },
  computerLog: async () => copy(computerLog),
  computerUndos: async () => copy(computerUndos),
  undoComputer: async ({ id }) => { computerUndos.find((u) => u.id === id)!.reverted = true; return copy(computerUndos); },
  revertEdit: async ({ editId }) => { const e = edits.find((x) => x.id === editId)!; if (editId === 'e2') throw new Error("Error invoking remote method 'edit:revert': Error: Файл изменился после этой правки. Откатите сначала более свежую."); e.reverted = true; return copy(e); },
  onAgent: (f) => { listeners.agent.push(f); },
  noteDoc: async (id) => doc(id),
  noteCategories: async () => categories(),
  saveNote: async ({ id, text }) => { if (!/^---\n[\s\S]*\n---/.test(text)) throw new Error("Error invoking remote method 'note:save': Error: В начале нужны поля между ---: name и description."); const next = saved(id, text, docs.get(id)); docs.set(id, next); versions.set(id, [{ versionId: uid(), at: Date.now(), title: next.title, action: 'save', text }, ...(versions.get(id) ?? [])]); changed([id]); return copy(next); },
  createNote: async ({ category, text }) => { const id = `${category}/${/^name:\s*(.+)$/m.exec(text)?.[1] ?? 'skill'}`; docs.set(id, saved(id, text)); changed([id]); return doc(id)!; },
  removeNote: async (id) => { removed.set(id, docs.get(id)!); docs.delete(id); changed([id]); },
  resetNote: async (id) => { const d = removed.get(id) ?? docs.get(id)!; removed.delete(id); docs.set(id, { ...d, text: d.original ?? d.text, original: undefined, origin: 'builtin', issues: [] }); changed([id]); return doc(id)!; },
  changedNotes: async () => [...docs.values()].flatMap((d) => (d.origin === 'builtin' ? [] : [{ id: d.id, title: d.title, origin: d.origin, baseChanged: d.baseChanged, at: now - HOUR }])),
  removedNotes: async () => [...removed.values()].map(({ id, title }) => ({ id, title })),
  noteVersions: async (id) => (versions.get(id) ?? []).map(({ text: _t, ...v }) => v),
  noteVersion: async ({ id, versionId }) => copy(versions.get(id)!.find((v) => v.versionId === versionId)!),
  restoreNote: async ({ id, versionId }) => { const v = versions.get(id)!.find((x) => x.versionId === versionId)!; docs.set(id, saved(id, v.text, docs.get(id))); changed([id]); return doc(id)!; },
  proposals: async () => copy(proposals),
  acceptProposal: async ({ proposalId, text }) => { const p = proposals.find((x) => x.id === proposalId)!; proposals = proposals.filter((x) => x !== p); docs.set(p.noteId, saved(p.noteId, text ?? p.text, docs.get(p.noteId))); changed([p.noteId]); return doc(p.noteId)!; },
  rejectProposal: async (id) => { proposals = proposals.filter((p) => p.id !== id); changed([]); },
  onKnowledge: (f) => { listeners.knowledge.push(f); },
  skills: async () => ({ skills: skills.map((s) => copy(s.skill)), settings: { auto: false, askAlways: [] } }),
  skill: async (id) => copy(getSkill(id)),
  saveSkill: async ({ id, description, body }) => { const s = getSkill(id), version = Math.max(...s.skill.versions) + 1; s.bodies.push({ version, description, body }); return touch(id, { version, description, versions: [...s.skill.versions, version] }); },
  acceptSkill: async (id) => touch(id, { version: getSkill(id).skill.pending!.version, pending: undefined, comparison: undefined }),
  rejectSkill: async (id) => touch(id, { pending: undefined, comparison: undefined }),
  rollbackSkill: async ({ id, version }) => touch(id, { version }),
  setSkillState: async ({ id, state }) => touch(id, { state }),
  removeSkill: async (id) => { skills = skills.filter((s) => s.skill.id !== id); packEvent({ type: 'changed', what: 'skills' }); },
  setSkillSettings: async (s) => s,
  packs: async () => copy(packs),
  previewPack: async (url) => { await wait(500); if (!url.includes('github.com/')) throw new Error('Нужен адрес вида https://github.com/автор/репозиторий.'); return { staged: 'st1', name: url.split('/').at(-1)!, url, commit: '51f0aa9e3c77', license: 'MIT', size: 5_200_000, files: 310, skippedLinks: 0, found: { license: 'MIT', kinds: ['skills', 'mcp'], skills: ['scene-setup', 'physics-tuning'], mcp: ['godot-mcp'], godot: [], scripts: ['build.py'], packages: ['package.json'] } }; },
  addPack: async () => { const p = { ...packs[0]!, id: uid(), name: 'jolt-kit' }; packs = [...packs, p]; packEvent({ type: 'changed', what: 'packs' }); return copy(p); },
  packNotes: async () => [{ title: 'Когда брать', markdown: 'Нужен мир, который игрок копает. Для обычных гор хватит карты высот.' }, { title: 'Первый мир', stale: true, markdown: 'Узел `VoxelLodTerrain`, генератор `VoxelGeneratorNoise2D`.' }],
  checkPack: async (id) => (id === 'pk1' ? { preview: { staged: 'st2', name: 'godot_voxel', url: packs[0].url, commit: 'be77d01c1f2a', license: 'MIT', size: 18_700_000, files: 1251, skippedLinks: 0, found: packs[0].found }, diff: { added: ['doc/source/mesh_sdf.md'], removed: [], changed: ['doc/source/generators.md', 'SConstruct'], staleNotes: ['Первый мир'] } } : null),
  updatePack: async ({ id }) => copy(packs.find((p) => p.id === id)!),
  setPackProjects: async ({ id, projects: list }) => { const p = packs.find((x) => x.id === id)!; p.projects = list; return copy(p); },
  allowPackScripts: async ({ id, allow }) => { const p = packs.find((x) => x.id === id)!; p.scriptsAllowed = allow; return copy(p); },
  removePack: async (id) => { packs = packs.filter((p) => p.id !== id); packEvent({ type: 'changed', what: 'packs' }); },
  searchPlugins: async () => { await wait(700); return { candidates: CANDIDATES.map(({ warnings: _w, ...c }): Candidate => c), failed: ['crates'] }; },
  cancelPlugins: async () => {},
  comparePlugins: async (list) => list.map((c) => CANDIDATES.find((x) => x.name === c.name)!),
  planInstall: async ({ projectId, target }) => { const plan: InstallPlan = { id: uid(), stack: target.stack, name: target.name, version: target.version ?? '1.5', dir: projects.find((p) => p.id === projectId)?.folder ?? '', downloads: ['github.com/Zylann/godot_voxel, выпуск 1.5, 21 МБ'], changes: ['addons/zylann.voxel: новая папка', 'project.godot: включить плагин'], commands: [], hash: 'sha256 9f2c…e1', scripts: [], notes: ['Перезапустите редактор Godot после установки.'], repo: 'https://github.com/Zylann/godot_voxel' }; plans.set(plan.id, plan); return copy(plan); },
  runInstall: async (id) => { packEvent({ type: 'install', planId: id, stage: 'asking' }); await wait(300); packEvent({ type: 'install', planId: id, stage: 'installing' }); await wait(900); installs = [{ id: uid(), at: Date.now(), plan: plans.get(id)! }, ...installs]; packEvent({ type: 'install', planId: id, stage: 'done' }); return true; },
  cancelInstall: async () => {}, installs: async () => copy(installs), rollbackInstall: async (id) => { installs = installs.filter((i) => i.id !== id); packEvent({ type: 'changed', what: 'installs' }); },
  onPack: (f) => { listeners.pack.push(f); },
  models: async (p) => (p === 'claude-code' ? { models: ['default', 'fable', 'opus', 'sonnet', 'haiku'] } : p === 'ollama' ? { models: [], error: 'Ollama не отвечает', kind: 'no-ollama' } : { models: [], error: 'Нет ключа', kind: 'no-key' }),
  settings: async () => copy(settings), setKey: async () => copy(settings), setExternalScripts: async () => copy(settings), addServer: async () => copy(settings), removeServer: async () => copy(settings),
  scripts: async () => [{ name: 'brief', description: 'Выжимка из базы по задаче', params: ['task'] }], openLink: async () => {},
  updateState: async () => update, checkUpdate: async () => update, setAutoUpdate: async () => update, installUpdate: async () => {}, onUpdate: () => {}, onRead: () => {},
};
(window as { brain?: Api }).brain = api;
