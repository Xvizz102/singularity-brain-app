---
id: no-n-plus-one
title: "Без запросов в цикле"
category: 11-performance
kind: dont
tags: ["performance", "database", "ai-slop"]
links: ["paginate-lists"]
sources: []
---

## Правило
Один запрос с join или `in (...)`.

## Почему
100 строк дают 101 запрос.

## Хорошо
`where author_id = any($1)`.

## Плохо
`for (p of posts) await getAuthor(p)`.

## Как проверить
Включи лог SQL и посчитай.

## Источник
Эвристика или практика команды, первичным источником не подтверждена.
