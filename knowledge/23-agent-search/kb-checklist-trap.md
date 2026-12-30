---
id: kb-checklist-trap
title: "Пустой ответ чек-листа: бери из available"
category: 23-agent-search
kind: do
tags: ["search", "knowledge-base"]
links: ["kb-pick-tool", "kb-empty-result"]
sources: []
---

## Правило
Если `get_checklist` вернул не массив, а `{checklists: [], message, available}`, выбери тему из `available` и повтори с `category`.

## Почему
Под твой `task` или `category` ничего нет; чужой чек-лист сервер не подставляет.

## Хорошо
`{"task":"qqqzzz"}` дал пустой `checklists`, следом `{"category":"10-security"}`.

## Плохо
Считать пустой `checklists` пройденной проверкой.

## Как проверить
В конце задачи пройден чек-лист с подходящим заголовком или сказано, что его нет.

## Источник
Эвристика или практика команды, первичным источником не подтверждена.
