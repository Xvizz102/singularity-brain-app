---
id: less-js
title: "Меньше JavaScript на старте"
category: 11-performance
kind: do
tags: ["performance", "js"]
links: ["inp-200", "performance-budget"]
sources: ["https://web.dev/articles/top-cwv", "https://web.dev/articles/optimize-inp"]
---

## Правило
Code splitting, удаление неиспользуемого, без лишних библиотек.

## Почему
Разбор и выполнение блокируют ввод.

## Хорошо
`import()` для редкого экрана.

## Плохо
Вся lodash и moment ради одной даты.

## Как проверить
Coverage в DevTools.
