---
title: "Нативный HTML раньше ARIA"
---

## Правило
`<button>`, `<a href>`, `<input>`, `<nav>` вместо div с ролями.

## Почему
Первое правило ARIA; плохой ARIA хуже никакого.

## Хорошо
`<button type="button">`.

## Плохо
`<div role="button">` без клавиатуры.

## Как проверить
Найди `onClick` на `div` и `span`.
