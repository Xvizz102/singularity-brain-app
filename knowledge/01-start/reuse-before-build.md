---
id: reuse-before-build
title: "Сначала готовое, потом своё"
category: 01-start
kind: do
tags: ["start", "design-system"]
links: ["design-tokens", "native-elements-first"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA"]
---

## Правило
Проверь, есть ли нативный элемент или компонент проекта, прежде чем писать новый.

## Почему
Нативный элемент уже умеет фокус, клавиатуру и роли.

## Хорошо
`<button>`, `<dialog>`, `<progress>`.

## Плохо
`div` с `onClick` и самодельный progressbar на ARIA.

## Как проверить
Для каждого нового компонента есть причина, почему готовый не подошёл.
