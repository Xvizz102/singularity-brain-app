---
id: consistent-style
title: "Стиль задаёт линтер"
category: 09-architecture
kind: do
tags: ["code", "process"]
links: ["named-exports", "agent-follow-conventions"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Правило
Форматтер и линтер в CI; массовое переформатирование отдельным коммитом.

## Почему
Споры о стиле прячут смысл диффа.

## Хорошо
`npm run lint` в CI.

## Плохо
Фича вместе с переформатированием всего файла.

## Как проверить
Дифф содержит только смысловые строки.
