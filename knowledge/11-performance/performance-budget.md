---
id: performance-budget
title: "Бюджет в CI"
category: 11-performance
kind: do
tags: ["performance", "process"]
links: ["less-js", "two-fonts-max"]
sources: ["https://web.dev/articles/performance-budgets-101"]
---

## Правило
Лимиты на размер JS, картинок, число шрифтов и сторонних запросов; сборка падает при превышении.

## Почему
Без лимита всё растёт.

## Хорошо
Lighthouse CI или bundlesize.

## Плохо
«Потом оптимизируем».

## Как проверить
CI показывает размер бандла.
