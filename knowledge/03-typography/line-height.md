---
id: line-height
title: "Интерлиньяж около 1.5 в тексте"
category: 03-typography
kind: do
tags: ["typography", "a11y"]
links: ["text-spacing", "line-length"]
sources: ["https://www.w3.org/TR/WCAG22/#text-spacing"]
---

## Правило
Абзацы `line-height` 1.4-1.6, крупные заголовки 1.1-1.25.

## Почему
WCAG 1.4.12 требует, чтобы ничего не ломалось при line-height 1.5.

## Хорошо
`p { line-height: 1.5 }`.

## Плохо
`line-height: 1` на абзаце.

## Как проверить
Выстави 1.5 принудительно: блоки не наезжают.
