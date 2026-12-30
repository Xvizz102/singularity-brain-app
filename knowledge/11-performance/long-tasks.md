---
id: long-tasks
title: "Дроби задачи длиннее 50 ms"
category: 11-performance
kind: do
tags: ["performance", "js"]
links: ["inp-200"]
sources: ["https://web.dev/articles/optimize-long-tasks"]
---

## Правило
Отдавай поток: `scheduler.yield()` с фолбэком на `setTimeout`.

## Почему
Пока задача идёт, клик ждёт.

## Хорошо
Yield каждые 50 ms в цикле.

## Плохо
Один цикл на 400 ms.

## Как проверить
Performance панель, красные long tasks.
