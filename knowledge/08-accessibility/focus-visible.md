---
id: focus-visible
title: "Виден фокус"
category: 08-accessibility
kind: do
tags: ["a11y", "keyboard", "css"]
links: ["nontext-contrast", "focus-not-obscured"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/CSS/:focus-visible", "https://www.w3.org/TR/WCAG22/#focus-visible"]
---

## Правило
Стиль через `:focus-visible` с контрастом не ниже 3:1.

## Почему
WCAG 2.4.7: без кольца клавиатурой не пользуются.

## Хорошо
`:focus-visible { outline: 2px solid var(--focus) }`.

## Плохо
`*:focus { outline: none }`.

## Как проверить
`grep -r "outline: *none"` и пройти Tab.
