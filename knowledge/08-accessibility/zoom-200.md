---
id: zoom-200
title: "Работает при 200%"
category: 08-accessibility
kind: do
tags: ["a11y"]
links: ["relative-units", "reflow-320"]
sources: ["https://www.w3.org/TR/WCAG22/#resize-text"]
---

## Правило
Зум не отключён и не ломает функции.

## Почему
WCAG 1.4.4.

## Хорошо
`<meta name="viewport" content="width=device-width, initial-scale=1">`.

## Плохо
`maximum-scale=1`.

## Как проверить
Ctrl и + до 200%.
