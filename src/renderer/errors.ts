/** Модели читают ошибки по-английски, человек по-русски. Код стоит в начале: «[plan-expired] Plan expired…». */
const TEXTS: Record<string, string> = {
  'plan-expired': 'План устарел. Составьте его заново.',
  'needs-scripts': 'Этот пакет не ставится без запуска своего кода.',
  'install-failed-restored': 'Установка не удалась. Проект возвращён в прежний вид.',
  'install-failed-broken': 'Установка не удалась, и вернуть проект целиком не вышло. Нажмите «Откатить» ещё раз.',
  'no-godot': 'В папке проекта нет project.godot. Плагин Godot ставить некуда.',
  'no-addons': 'В архиве нет папки addons, это не плагин Godot.',
  'not-npm': 'Проект собран не на npm, а приложение пока умеет только npm.',
  'server-exists': 'Такой MCP-сервер в проекте уже есть.',
  'preview-expired': 'Просмотр устарел. Откройте репозиторий ещё раз.',
  'bad-url': 'Нужен адрес вида https://github.com/автор/репозиторий.',
  'repo-missing': 'Репозиторий пуст, закрыт или не существует.',
  'archive-bad': 'Архив повреждён или небезопасен, поэтому приложение его не распаковало.',
  'too-big': 'Файл слишком большой.',
  offline: 'Сервер не ответил. Проверьте интернет и повторите.',
  'no-folder': 'У проекта нет папки. Выберите её на экране «Проект».',
  'edit-changed': 'Файл изменился после этой правки. Откатите сначала более свежую.',
  'edit-reverted': 'Эта правка уже откачена.',
  coordinator: 'Координатора нельзя удалить отдельно от проекта.',
  'forbidden-folder': 'Эту папку агентам отдавать нельзя: в ней системные файлы или данные приложения.',
  personal: 'Личный проект удалить нельзя.',
  busy: 'Агент ещё работает. Остановите его и повторите.',
  'not-found': 'Этого уже нет. Обновите экран.',
  'swarm-running': 'Рой уже работает. Дождитесь его или остановите.',
};
/** Пока код не пришёл, частые тексты узнаются по словам. */
const GUESS: [RegExp, string][] = [
  [/plan expired/i, 'plan-expired'], [/without running its scripts/i, 'needs-scripts'], [/project restored/i, 'install-failed-restored'], [/no project\.godot/i, 'no-godot'],
  [/no addons\//i, 'no-addons'], [/preview expired/i, 'preview-expired'], [/expected https:\/\/github/i, 'bad-url'], [/repository is empty/i, 'repo-missing'],
  [/archive|corrupt|zip|tar\b/i, 'archive-bad'], [/too large|exceeds/i, 'too-big'], [/returned \d{3}|fetch failed|ENOTFOUND|ECONN|ETIMEDOUT/i, 'offline'],
];

/** Русский текст и исходный, если он отличается: его прячут в подробности. */
export function plainError(cause: unknown): { text: string; detail?: string } {
  let raw = String((cause as Error)?.message ?? cause).replace(/^Error invoking remote method '[^']+': (\w*Error: )?/, '');
  // Проверка полей отдаёт список замечаний в JSON.
  if (raw.startsWith('[{') || raw.startsWith('[\n')) try { raw = (JSON.parse(raw) as { message: string }[]).map((x) => x.message).join('. '); } catch { /* обычный текст */ }
  const [, code, rest] = /^\[([a-z-]+)\]\s*([\s\S]*)$/.exec(raw) ?? [undefined, undefined, raw];
  const known = TEXTS[code ?? GUESS.find(([words]) => words.test(raw))?.[1] ?? ''];
  if (known) return { text: known, detail: rest };
  if (/[а-яё]/i.test(rest)) return { text: rest };
  return { text: 'Не получилось.', detail: rest };
}
