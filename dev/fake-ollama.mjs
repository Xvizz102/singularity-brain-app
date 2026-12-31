// Подставная Ollama: отвечает по сценарию, чтобы гонять всё приложение без ключей и сети.
import { createServer } from 'node:http';

const call = (name, args = {}) => ({ function: { name, arguments: args } });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** Сценарий: по последнему сообщению человека или ведущего, набору инструментов и номеру шага. */
function script(task, has, step, last) {
  if (has('board_post') && !has('swarm_start') && !task.includes('ROY')) {
    const file = /site\/\w+\.\w+/.exec(task)?.[0] ?? 'site/part.txt';
    return [[call('board_post', { key: file, text: `Taking ${file}` })], [call('write_file', { path: file, content: `/* ${file} */\n` })]][step] ?? `Файл ${file} готов.`;
  }
  if (task.includes('MENU')) return [
    [call('write_file', { path: 'menu.html', content: '<main>\n  <h1>Меню</h1>\n  <p>Кофе и выпечка</p>\n</main>\n' })],
    [call('edit_file', { path: 'menu.html', old: 'Кофе и выпечка', new: 'Кофе, выпечка и завтраки' })],
    [call('spawn_agent', { title: 'Написать фильтр', task: 'FILTER: write filter.js' })],
  ][step] ?? 'Страница меню собрана, фильтр пишет субагент.';
  if (task.includes('FILTER')) return [
    [call('write_file', { path: 'filter.js', content: 'export const only = (kind) => (card) => card.kind === kind;\n' })],
    [call('run_command', { command: 'ls -la && echo готово' })],
  ][step] ?? 'Фильтр работает.';
  if (task.includes('CHECK')) return step ? 'Жду вашего ответа.' : [call('ask_user', { question: 'Проверять только меню или весь сайт?' })];
  if (task.includes('кофейн')) {
    const id = /"id":\s*"([^"]+)"/.exec(last)?.[1];
    return [
      [call('route', { task: 'Build a menu page for a cafe website' })],
      [call('read_skill', { id: id ?? 'commercial/landing-page' })],
      [call('spawn_thread', { title: 'Собрать страницу меню', task: 'MENU: build menu.html' }), call('spawn_thread', { title: 'Проверить доступность', task: 'CHECK: accessibility' })],
    ][step] ?? 'Разделил на два треда: один **собирает меню**, второй проверяет доступность.';
  }
  if (task.includes('всем роем') && has('swarm_start') && step === 0) return [call('swarm_start', { tasks: ['header.html', 'cart.js', 'style.css'].map((f) => ({ role: { 'header.html': 'Шапка', 'cart.js': 'Корзина', 'style.css': 'Стили' }[f], goal: `Write site/${f}`, files: [`site/${f}`], done_when: 'file exists' })) })];
  return 'Принял, работа идёт дальше.';
}

export function fakeOllama(port = 11434, pace = 60) {
  const server = createServer(async (req, res) => {
    if (req.url === '/api/tags') return res.end(JSON.stringify({ models: [{ name: 'test-model' }, { name: 'second-model' }] }));
    let body = '';
    for await (const part of req) body += part;
    const { messages, tools = [] } = JSON.parse(body);
    const from = messages.findLastIndex((m) => m.role === 'user');
    const names = new Set(tools.map((t) => t.function.name));
    const step = messages.slice(from + 1).filter((m) => m.role === 'assistant').length;
    const reply = script(messages[from].content, (n) => names.has(n), step, messages.at(-1).content);
    const send = (value) => res.write(`${JSON.stringify(value)}\n`);
    await wait(pace * 5);
    if (Array.isArray(reply)) send({ message: { role: 'assistant', content: '', tool_calls: reply } });
    else for (const word of reply.split(/(?<= )/)) { send({ message: { role: 'assistant', content: word } }); await wait(pace); }
    send({ done: true, prompt_eval_count: 900, eval_count: 60 });
    res.end();
  });
  return new Promise((done) => server.listen(port, '127.0.0.1', () => done(server)));
}
