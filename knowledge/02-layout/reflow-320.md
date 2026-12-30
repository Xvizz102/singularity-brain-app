---
id: reflow-320
title: "Без горизонтального скролла на 320px"
category: 02-layout
kind: do
tags: ["layout", "a11y"]
links: ["mobile-first-scope", "zoom-200"]
sources: ["https://www.w3.org/TR/WCAG22/#reflow"]
---

## Правило
Контент перестраивается при ширине 320 CSS px; исключения только для карт, таблиц и прочего двумерного.

## Почему
Это требование WCAG 1.4.10, так же выглядит зум 400%.

## Хорошо
Широкая таблица скроллится внутри своей обёртки.

## Плохо
Вся страница ездит вбок.

## Как проверить
DevTools, ширина 320: `document.documentElement.scrollWidth <= 320`.
