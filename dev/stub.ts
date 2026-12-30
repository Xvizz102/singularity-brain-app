/**
 * Заглушка главного процесса для разработки интерфейса в обычном браузере: node dev/preview.mjs.
 * В сборку приложения не попадает. Типы те же, что у preload, поэтому расхождение ловит tsc.
 */
import type { Api, Settings } from '../src/preload';
import type { Agent, AgentEvent, AgentInfo, Approval, FileEdit, Project } from '../src/shared/agents';
import type { KnowledgeEvent, NoteDoc, NoteProposal, NoteVersion } from '../src/shared/knowledge-ipc';
import type { Assessment, Candidate, InstallPlan, InstallRecord, PackEvent, PackInfo, SkillDetail } from '../src/shared/packs';
import type { Graph, Note, ToolStep } from '../src/shared/types';

declare const DATA: { graph: Graph; notes: Note[] };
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
    { role: 'assistant', model: 'claude-code/opus', steps: [step('search_knowledge', 'карточка товара', { ids: ['spacing-scale', 'alignment-grid'] }), step('get_checklist', 'форма входа'), step('spawn_thread', 'Собрать страницу меню'), step('spawn_thread', 'Проверить доступность сайта')],
      content: 'Разделил на два треда, они уже работают.\n\n- **Собрать страницу меню**: карточки, фильтр, вид на телефоне. Отступы берёт из шкалы, см. [spacing-scale].\n- **Проверить доступность сайта**: контраст, клавиатура, подписи полей.\n\nСтраницу «О нас» не трогаю, как записано в памяти.' },
    { role: 'user', from: 'cafe-t3', content: 'Фото сжаты: 14 файлов, было 11,2 МБ, стало 1,9 МБ. Размеры прописаны, сдвигов при загрузке нет.' },
    { role: 'assistant', model: 'claude-code/opus', content: 'Фото готовы: стали в шесть раз легче, страница больше не дёргается при загрузке. Меню и проверка доступности ещё идут.' },
  ] }),
  agent('cafe-t1', 'cafe', 'thread', 'Собрать страницу меню', 'working', 3 * MIN, { parentId: 'cafe-c', usage: { input: 655_000, output: 51_000 }, messages: [
    { role: 'user', from: 'cafe-c', content: 'Собери страницу меню: карточки напитков, фильтр по категориям, удобный вид на телефоне. Отступы и цвета из tokens.css.' },
    { role: 'assistant', model: 'claude-code/sonnet', steps: [step('list_files', 'src/pages'), step('read_file', 'src/styles/tokens.css'), step('get_note', 'spacing-scale', { ids: ['spacing-scale'] }), step('write_file', 'src/pages/menu.astro'), step('edit_file', 'src/styles/card.css'), step('run_command', 'npm run build', { state: 'fail', exitCode: 1, output: 'src/pages/menu.astro:14:22\n  error  Property "price" does not exist on type "Drink"\n\n✖ 1 error' }), step('edit_file', 'src/data/drinks.ts'), step('run_command', 'npm run build', { exitCode: 0, output: '> astro build\n\n✓ 9 page(s) built in 1.84s\n✓ Complete!' })],
      content: 'Страница собрана, сборка проходит. Дальше фильтр: отдал его субагенту, сам проверяю вид на узком экране.' },
  ] }),
  agent('cafe-s1', 'cafe', 'subagent', 'Написать фильтр по категориям', 'working', 2 * MIN, { parentId: 'cafe-t1', usage: { input: 88_000, output: 9_400 }, messages: [{ role: 'user', from: 'cafe-t1', content: 'Сделай фильтр карточек по категории без перезагрузки. Выбор храни в адресе страницы.' }] }),
  agent('cafe-s2', 'cafe', 'subagent', 'Проверить меню на ширине 360', 'done', MIN, { parentId: 'cafe-t1', usage: { input: 61_000, output: 4_100 }, messages: [{ role: 'user', from: 'cafe-t1', content: 'Открой страницу на ширине 360 и опиши, что ломается.' }, { role: 'assistant', content: 'Ничего не вылезает. Цена в карточке «Раф» переносится на вторую строку, это терпимо.' }] }),
  agent('cafe-t2', 'cafe', 'thread', 'Проверить доступность сайта', 'needs_you', 6 * MIN, { parentId: 'cafe-c', usage: { input: 240_000, output: 17_000 }, messages: [
    { role: 'user', from: 'cafe-c', content: 'Проверь доступность всего сайта и исправь найденное.' },
    { role: 'assistant', model: 'claude-code/sonnet', steps: [step('get_note', 'contrast-check', { ids: ['contrast-aa'] }), step('read_file', 'src/layouts/Base.astro'), step('edit_file', 'src/layouts/Base.astro')], content: 'Нашёл три места: серый текст в подвале, поле подписки без подписи и пропавшая рамка фокуса. Первые два исправил. Чтобы проверить остальное, нужно прогнать тест.' },
  ] }),
  agent('cafe-t3', 'cafe', 'thread', 'Сжать фотографии для главной', 'done', 22 * MIN, { parentId: 'cafe-c', usage: { input: 120_000, output: 6_000 }, messages: [{ role: 'user', content: 'Сожми фото' }, { role: 'assistant', content: 'Фото сжаты.' }] }),
  ...['Подключить шрифт с кириллицей', 'Настроить выкладку на Cloudflare', 'Сделать подвал с картой', 'Исправить меню на айфоне', 'Собрать главную', 'Завести проект на Astro', 'Выбрать палитру'].map((title, i) => agent(`cafe-o${i}`, 'cafe', 'thread', title, i === 3 ? 'stopped' : 'done', (i + 1) * DAY, { parentId: 'cafe-c', usage: { input: 40_000 * (i + 1), output: 3000 } })),
  agent('godot-c', 'godot', 'coordinator', 'Координатор', 'idle', 2 * HOUR, { usage: { input: 98_000, output: 11_000 } }),
  agent('godot-t1', 'godot', 'thread', 'Выбрать движок воксельного ландшафта', 'needs_you', 14 * MIN, { parentId: 'godot-c', usage: { input: 77_000, output: 6000 }, messages: [{ role: 'user', content: 'Найди, на чём сделать копаемый мир' }, { role: 'assistant', model: 'claude-code/sonnet', content: 'Подходят два плагина: **Voxel Tools** умеет копать на лету, **Terrain3D** быстрее рисует, но рельеф в игре не меняет.\n\nМир должен меняться во время игры или только в редакторе?' }] }),
  agent('godot-t2', 'godot', 'thread', 'Подключить Jolt Physics', 'failed', 50 * MIN, { parentId: 'godot-c', usage: { input: 31_000, output: 2000 }, messages: [{ role: 'user', content: 'Подключи Jolt' }] }),
  agent('own-c', 'own', 'coordinator', 'Координатор', 'idle', 3 * DAY),
  agent('own-t1', 'own', 'thread', 'Какие отступы взять в карточке товара?', 'idle', 3 * DAY, { messages: [{ role: 'user', content: 'Какие отступы взять в карточке товара?' }, { role: 'assistant', model: 'claude-code/haiku', content: 'Все отступы из одной шкалы: [spacing-scale].' }] }),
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
if (mode === 'empty') { projects = []; agents = []; approvals = []; edits = []; }

// --- Заметки ---
const notes = new Map(DATA.notes.map((n) => [n.id, { ...n, ...n.ru }]));
const docs = new Map<string, NoteDoc>();
const doc = (id: string): NoteDoc | null => {
  const n = notes.get(id);
  if (!n) return null;
  if (!docs.has(id)) docs.set(id, { id, category: n.category, kind: n.kind, tags: n.tags, links: n.links, sources: n.sources, ru: { title: n.title, body: n.body }, en: { title: 'Spacing only from the scale', body: '## Rule\nEvery spacing value comes from one scale, for example 4, 8, 12, 16, 24, 32, 48.\n\n## Why\nArbitrary values create an uneven rhythm that is visible without a ruler.\n\n## Good\n`gap: var(--space-4)`.\n\n## Bad\n`margin: 13px 0 27px 11px`.\n\n## Check\nSearch the CSS for spacing values that are not on the scale.' }, stale: false, origin: 'builtin', baseChanged: false });
  return copy(docs.get(id)!);
};
const versions = new Map<string, NoteVersion[]>();
{
  const d = doc('spacing-scale');
  if (d && mode !== 'empty') {
    const original = { ru: d.ru, en: d.en };
    const edited: NoteDoc = { ...d, origin: 'edited', stale: true, original, ru: { ...d.ru, body: d.ru.body.replace('4, 8, 12, 16, 24, 32, 48', '4, 8, 12, 16, 24, 32, 48, 64') } };
    docs.set(d.id, edited);
    versions.set(d.id, [{ ...edited, versionId: 'v2', at: now - HOUR, title: d.ru.title, action: 'save' }, { ...d, versionId: 'v1', at: now - 2 * DAY, title: d.ru.title, action: 'save' }]);
  }
}
let proposals: NoteProposal[] = mode === 'empty' ? [] : [
  { id: 'p1', createdAt: now - 8 * MIN, agentId: 'cafe-t2', type: 'new', noteId: 'focus-ring-on-dark', reason: 'В проекте дважды пропадала рамка фокуса на тёмном фоне, правила об этом в базе нет.', meta: { category: '08-accessibility', kind: 'do', tags: ['focus', 'contrast'], links: ['alignment-grid'], sources: ['https://www.w3.org/TR/WCAG22/'] },
    ru: { title: 'Рамка фокуса видна и на тёмном фоне', body: '## Правило\nРамка фокуса отличается от фона не меньше чем в 3 раза по контрасту.\n\n## Почему\nБез неё с клавиатуры не видно, где ты.' }, en: { title: 'Focus ring stays visible on dark backgrounds', body: '## Rule\nThe focus ring has at least 3:1 contrast against the background.\n\n## Why\nWithout it keyboard users lose their place.' } },
  { id: 'p2', createdAt: now - HOUR, agentId: 'cafe-t1', type: 'edit', noteId: 'alignment-grid', reason: 'На телефоне правый край для чисел мешает читать, добавил исключение.', meta: { category: '02-layout', kind: 'do', tags: ['layout'], links: ['spacing-scale'], sources: [] },
    ru: { title: 'Общие линии выравнивания', body: (notes.get('alignment-grid')?.body ?? '').replace('по правому краю.', 'по правому краю. На ширине до 400 пикселей числа стоят под подписью, слева.') } },
];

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

/** Ответ любого агента: думает, читает заметки, пишет текст. */
async function answer(id: string, text: string): Promise<void> {
  put(id, 'working');
  const steps: ToolStep[] = [], ids = DATA.graph.nodes.filter((_, i) => (i * 37 + id.length) % 53 === 0).slice(0, 4).map((n) => n.id);
  const alive = () => find(id)?.state === 'working';
  for (const [name, detail, found] of [['search_knowledge', text.slice(0, 40), ids], ['get_note', ids[0], [ids[0]]]] as const) {
    if (!alive()) return;
    const s = step(name, detail, { state: 'run' }), index = steps.push(s) - 1;
    emit({ type: 'tool', agentId: id, index, step: s });
    await wait(700);
    s.state = 'ok'; s.ids = [...found];
    emit({ type: 'read', agentId: id, ids: [...found] });
    emit({ type: 'tool', agentId: id, index, step: s });
  }
  const reply = `Взял правило [${ids[0]}] и готов начать. Разобью работу на шаги и покажу первый результат.`;
  for (const word of reply.split(/(?<= )/)) { if (!alive()) return; emit({ type: 'text', agentId: id, delta: word }); await wait(30); }
  find(id).messages.push({ role: 'assistant', content: reply, steps, model: 'claude-code/sonnet' });
  put(id, find(id).role === 'coordinator' ? 'idle' : 'done');
}
/** Фоновая жизнь работающих агентов. */
if (mode === 'busy') void (async () => {
  await wait(600);
  const life: [string, ToolStep][] = [
    ['cafe-t1', step('read_file', 'src/components/Card.astro')], ['cafe-s1', step('get_note', 'alignment-grid', { ids: ['alignment-grid'] })],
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
  emit({ type: 'error', agentId: 'godot-t2', kind: 'limit', message: 'Лимит запросов исчерпан' });
})();

const settings: Settings = { keys: { anthropic: true, openai: false, gemini: false, openrouter: false }, persistentKeys: true, allowExternalScripts: false, mcpServers: mode === 'empty' ? [] : [{ name: 'github', transport: 'stdio', command: 'npx', args: [], allowed: [], tools: 26 }, { name: 'browser', transport: 'stdio', command: 'npx', args: [], allowed: [], tools: 0, error: 'программа не найдена' }] };
const update = { version: '0.2.0', auto: true, status: 'current' as const, busy: false };
const getSkill = (id: string) => skills.find((s) => s.skill.id === id)!;
const touch = (id: string, patch: Partial<SkillDetail['skill']>) => { Object.assign(getSkill(id).skill, patch); packEvent({ type: 'changed', what: 'skills' }); return copy(getSkill(id).skill); };

const api: Api = {
  graph: async () => ({ graph: copy(DATA.graph), errors: [] }), reload: async () => ({ graph: copy(DATA.graph), errors: [] }), chooseKnowledge: async () => null,
  note: async (id) => { const n = notes.get(id), d = docs.get(id); return n ? { ...n, ...(d && d.ru) } : null; },
  search: async (q) => { const words = q.toLowerCase().split(/\s+/); return [...notes.values()].filter((n) => words.every((w) => `${n.title} ${n.tags.join(' ')} ${n.body}`.toLowerCase().includes(w))).sort((a, b) => Number(b.title.toLowerCase().includes(words[0])) - Number(a.title.toLowerCase().includes(words[0]))).slice(0, 10).map((n) => ({ id: n.id, title: n.title, category: n.category, kind: n.kind, snippet: '' })); },
  projects: async () => copy(projects),
  createProject: async ({ name }) => { const p = project(uid(), name); projects.push(p); agents.push(agent(uid(), p.id, 'coordinator', 'Координатор', 'idle', 0)); return copy(p); },
  updateProject: async ({ id, patch }) => { const p = projects.find((x) => x.id === id)!; Object.assign(p, patch); return copy(p); },
  deleteProject: async (id) => { projects = projects.filter((p) => p.id !== id); },
  chooseFolder: async ({ id, clear }) => { const p = projects.find((x) => x.id === id)!; if (clear) delete p.folder; else p.folder = 'D:\\Проекты\\новый'; return copy(p); },
  agents: async (id) => agents.filter((a) => !id || a.projectId === id).map(info),
  approvals: async () => copy(approvals),
  openAgent: async (id) => copy(find(id) ?? null),
  newThread: async ({ projectId, title }) => { const a = agent(uid(), projectId, 'thread', title, 'idle', 0); agents.push(a); emit({ type: 'agent', agent: info(a) }); return info(a); },
  sendTo: async ({ agentId, text }) => { find(agentId).messages.push({ role: 'user', content: text }); if (find(agentId).state !== 'working') void answer(agentId, text); },
  setModel: async ({ agentId, model: m }) => { find(agentId).model = m; return info(find(agentId)); },
  resumeAgent: async (id) => void answer(id, 'Продолжай'),
  stopAgent: async (id) => { for (const a of agents) if ((a.id === id || a.parentId === id) && (a.state === 'working' || a.state === 'needs_you')) put(a.id, 'stopped'); },
  stopAll: async () => { for (const a of agents) if (a.state === 'working' || a.state === 'needs_you') put(a.id, 'stopped'); },
  deleteAgent: async (id) => { agents = agents.filter((a) => a.id !== id && a.parentId !== id); },
  edits: async (id) => copy(edits.filter((e) => e.projectId === id)),
  revertEdit: async ({ editId }) => { const e = edits.find((x) => x.id === editId)!; if (editId === 'e2') throw new Error("Error invoking remote method 'edit:revert': Error: Файл изменился после этой правки. Откатите сначала более свежую."); e.reverted = true; return copy(e); },
  onAgent: (f) => { listeners.agent.push(f); },
  noteDoc: async (id) => doc(id),
  noteCategories: async () => DATA.graph.categories.map((c) => ({ id: c.id, title: c.title, titleEn: c.id })),
  saveNote: async ({ id, ru, en, ...meta }) => { const d = doc(id)!, next: NoteDoc = { ...d, ...meta, ru, en: en ?? d.en, stale: !en, origin: d.origin === 'own' ? 'own' : 'edited', original: d.original ?? { ru: d.ru, en: d.en } }; docs.set(id, next); versions.set(id, [{ ...next, versionId: uid(), at: Date.now(), title: ru.title, action: 'save' }, ...(versions.get(id) ?? [])]); changed([id]); return copy(next); },
  createNote: async ({ ru, en, category, kind, tags = [], links = [], sources = [] }) => { const id = `own-${notes.size}`; notes.set(id, { id, title: ru.title, category, kind, tags, links, sources, body: ru.body, ru }); docs.set(id, { id, category, kind, tags, links, sources, ru, en: en ?? { title: '', body: '' }, stale: !en, origin: 'own', baseChanged: false }); changed([id]); return doc(id)!; },
  removeNote: async (id) => { notes.delete(id); changed([id]); },
  resetNote: async (id) => { docs.delete(id); changed([id]); return doc(id)!; },
  changedNotes: async () => (mode === 'empty' ? [] : [...docs.values()].filter((d) => d.origin !== 'builtin').map((d) => ({ id: d.id, title: d.ru.title, origin: d.origin as 'edited' | 'own', stale: d.stale, baseChanged: d.baseChanged, at: now - HOUR }))),
  removedNotes: async () => (mode === 'empty' ? [] : [{ id: 'old-rule', title: 'Не ставь иконки без подписей' }]),
  noteVersions: async (id) => (versions.get(id) ?? []).map(({ versionId, at, title, action }) => ({ versionId, at, title, action })),
  noteVersion: async ({ id, versionId }) => copy(versions.get(id)!.find((v) => v.versionId === versionId)!),
  restoreNote: async ({ id, versionId }) => { const v = versions.get(id)!.find((x) => x.versionId === versionId)!; docs.set(id, { ...doc(id)!, ru: v.ru, en: v.en, stale: v.stale }); changed([id]); return doc(id)!; },
  translateNote: async ({ ru }) => { await wait(900); const d = [...docs.values()].find((x) => x.ru.title === ru.title); return { title: d?.en.title || 'Translated title', body: (d?.en.body || '## Rule\nTranslated text.').replace('32, 48.', '32, 48, 64.') }; },
  cancelTranslate: async () => {},
  proposals: async () => copy(proposals),
  acceptProposal: async ({ proposalId }) => { const p = proposals.find((x) => x.id === proposalId)!; proposals = proposals.filter((x) => x !== p); if (!notes.has(p.noteId)) notes.set(p.noteId, { id: p.noteId, title: p.ru!.title, ...p.meta, body: p.ru!.body, ru: p.ru! }); changed([p.noteId]); return doc(p.noteId)!; },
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
