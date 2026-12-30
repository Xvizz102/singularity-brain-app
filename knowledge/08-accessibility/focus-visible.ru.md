---
title: "Виден фокус"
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
