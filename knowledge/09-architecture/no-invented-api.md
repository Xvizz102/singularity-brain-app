---
id: no-invented-api
title: "Не пиши API по памяти"
category: 09-architecture
kind: dont
tags: ["code", "ai-slop", "agent"]
links: ["agent-read-first", "verify-dependency-exists"]
sources: []
---

## Правило
Проверь метод и параметр в документации или типах установленной версии.

## Почему
Модели уверенно выдумывают опции.

## Хорошо
Открыл `node_modules/<pkg>/*.d.ts`.

## Плохо
`fs.readFile(path, { retry: 3 })`.

## Как проверить
`tsc` и один настоящий запуск.

## Источник
Эвристика или практика команды, первичным источником не подтверждена.
