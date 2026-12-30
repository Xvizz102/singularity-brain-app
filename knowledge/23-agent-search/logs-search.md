---
id: logs-search
title: "В логе ищи первую ошибку и окружение"
category: 23-agent-search
kind: do
tags: ["search", "logs", "debug"]
links: ["code-find-by-error", "no-sensitive-logs"]
sources: []
---

## Правило
`rg -n -i 'error|fatal' app.log | head`, потом `-C5` вокруг первой; `tail` для свежего.

## Почему
Последняя ошибка часто следствие первой.

## Хорошо
`rg -n -C5 -m1 -i 'error' app.log`.

## Плохо
Читать лог сверху целиком.

## Как проверить
Названа первая ошибка по времени.

## Источник
Эвристика или практика команды, первичным источником не подтверждена.
