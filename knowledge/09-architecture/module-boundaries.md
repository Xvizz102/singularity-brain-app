---
id: module-boundaries
title: "Логика отдельно от UI и ввода-вывода"
category: 09-architecture
kind: do
tags: ["code", "architecture"]
links: ["no-speculative-abstractions", "test-public-interface"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Правило
Расчёты в чистых функциях, побочные эффекты на краях.

## Почему
Тестируется без браузера и базы.

## Хорошо
`calcTotal(items)` отдельно от компонента.

## Плохо
Компонент на 600 строк с fetch и формулами.

## Как проверить
Можно ли тестировать правило без рендера.
