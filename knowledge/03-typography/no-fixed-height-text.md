---
id: no-fixed-height-text
title: "Не фиксируй высоту текстовых блоков"
category: 03-typography
kind: dont
tags: ["typography", "css"]
links: ["text-spacing", "long-strings"]
sources: ["https://www.w3.org/TR/WCAG22/#text-spacing"]
---

## Правило
Для блоков с текстом `min-height`, а не `height`.

## Почему
Перевод, зум и интервалы увеличивают текст.

## Хорошо
`min-height: 2.75rem`.

## Плохо
`height: 40px; overflow: hidden`.

## Как проверить
Зум 200% и самый длинный перевод.
