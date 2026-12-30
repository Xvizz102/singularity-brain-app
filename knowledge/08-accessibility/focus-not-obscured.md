---
id: focus-not-obscured
title: "Фокус не спрятан под шапкой"
category: 08-accessibility
kind: do
tags: ["a11y", "keyboard"]
links: ["focus-visible"]
sources: ["https://www.w3.org/TR/WCAG22/#focus-not-obscured-minimum"]
---

## Правило
Элемент в фокусе не перекрыт целиком липкими панелями.

## Почему
WCAG 2.4.11.

## Хорошо
`scroll-padding-top` равен высоте шапки.

## Плохо
Фокус уезжает под cookie-баннер.

## Как проверить
Tab по странице с открытым баннером.
