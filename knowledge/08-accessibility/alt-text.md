---
id: alt-text
title: "alt по смыслу, декору пустой"
category: 08-accessibility
kind: do
tags: ["a11y", "images"]
links: ["no-text-in-image"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img", "https://www.w3.org/TR/WCAG22/#non-text-content"]
---

## Правило
Значимой картинке описание функции или содержания, декоративной `alt=""`.

## Почему
WCAG 1.1.1.

## Хорошо
`alt="Открыть корзину"`.

## Плохо
`alt="image123.png"` или без атрибута.

## Как проверить
`img:not([alt])` в консоли.
