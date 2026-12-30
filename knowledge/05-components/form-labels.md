---
id: form-labels
title: "У каждого поля видимый label"
category: 05-components
kind: do
tags: ["components", "forms", "a11y"]
links: ["no-placeholder-label", "autocomplete-tokens"]
sources: ["https://www.nngroup.com/articles/web-form-design/", "https://www.w3.org/TR/WCAG22/#labels-or-instructions"]
---

## Правило
`<label for>` над или рядом с полем.

## Почему
WCAG 3.3.2; подпись не должна исчезать при вводе.

## Хорошо
`<label for="email">Почта</label>`.

## Плохо
Только placeholder.

## Как проверить
Клик по подписи ставит фокус в поле.
