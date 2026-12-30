---
id: name-role-value
title: "У кнопки-иконки есть имя"
category: 08-accessibility
kind: do
tags: ["a11y"]
links: ["native-elements-first", "alt-text"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA", "https://www.w3.org/TR/WCAG22/#non-text-content"]
---

## Правило
Видимый текст или `aria-label`.

## Почему
Иначе скринридер говорит просто «кнопка».

## Хорошо
`<button aria-label="Закрыть">`.

## Плохо
`<button><svg/></button>`.

## Как проверить
Accessibility tree: нет пустых имён.
