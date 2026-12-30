---
id: native-elements-first
title: "Нативный HTML раньше ARIA"
category: 08-accessibility
kind: do
tags: ["a11y", "html"]
links: ["reuse-before-build", "name-role-value"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA"]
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
