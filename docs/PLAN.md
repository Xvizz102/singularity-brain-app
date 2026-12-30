# Singularity Brain: план

Десктопное приложение: 3D-галактика знаний для ИИ-агентов плюс чат с разными моделями.
Репозиторий: https://github.com/Xvizz102/singularity-brain-app

## Стек
Electron, TypeScript, Vite, Three.js. Сборки для Windows, macOS и Linux через GitHub Actions.

## База знаний (источник правды: файлы в репозитории)
`knowledge/<NN-категория>/<slug>.md`, frontmatter:
- `id`: уникальный slug
- `title`: строка
- `category`: папка, например `02-layout`
- `kind`: `do` | `dont` | `reference` | `checklist`
- `tags`: список строк
- `links`: список id связанных заметок
- `sources`: список URL
Тело: правило, почему, хороший пример, плохой пример, как проверить.

## Граф (контракт между базой и сценой)
```ts
type Graph = {
  center: { id: string; title: string };
  categories: { id: string; title: string; color: string; count: number }[];
  nodes: { id: string; title: string; category: string; kind: 'do'|'dont'|'reference'|'checklist' }[];
  edges: { from: string; to: string }[];
};
mountGalaxy(el: HTMLElement, graph: Graph, on: { select(id: string|null): void }): {
  focus(id: string): void; highlight(ids: string[]): void; setGraph(g: Graph): void; dispose(): void;
}
```

## Подключение агентов
Локальный MCP-сервер (stdio). Инструменты базы только читают: `search_knowledge`, `get_note`, `list_categories`, `get_checklist`.
Любой агент с поддержкой MCP берёт правила оттуда. Прочитанные агентом заметки подсвечиваются в галактике.

## Скрипты поверх MCP-инструментов
Модель отправляет один запрос `run_script`, скрипт сам делает вызовы и возвращает короткий итог.
- Внешние MCP-серверы (stdio и HTTP) добавляются в настройках.
- Обёртки `tools.<сервер>.<инструмент>(args)` строятся по списку инструментов, типы для модели выводятся из их JSON-схем.
- Инструменты модели: `run_script`, `list_scripts`, `save_script`. Встроенный скрипт `brief` даёт выжимку по задаче.
- Песочница: QuickJS (WebAssembly) в отдельном потоке. Нет доступа к файлам, сети, процессам и ключам. Есть лимиты времени, памяти, числа вызовов и размера ответа. `node:vm` не используется.
- Любой вызов внешнего инструмента требует подтверждения человека в диалоге главного процесса, пока человек сам не разрешил этот инструмент всегда. Пометке сервера readOnly приложение не доверяет.
- Внешним агентам скрипты доступны через наш MCP-сервер и выключены по умолчанию. Подтвердить там некому, поэтому такие вызовы отклоняются. Секреты серверов приложение им не передаёт.

## Чат
Один интерфейс провайдера, потоковый ответ, история хранится локально, модель переключается в чате.
- Claude: через установленный на компьютере Claude Code либо через ключ Anthropic API
- OpenAI, Gemini, OpenRouter: по ключу
- Ollama: локально, без ключа
Все модели получают одни и те же инструменты базы знаний.

## Безопасность
Ключи только в главном процессе, шифрование через Electron safeStorage. В репозитории, логах и renderer ключей нет.
contextIsolation и sandbox включены, nodeIntegration выключен, строгий CSP, Markdown санируется.

## Этапы
1. Прототип галактики
2. Каркас приложения, база, MCP, чат
3. Наполнение базы
4. Сборка воедино, проверка, установщики
