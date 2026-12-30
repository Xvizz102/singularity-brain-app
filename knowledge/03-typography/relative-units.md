---
id: relative-units
title: "Размеры шрифта в rem"
category: 03-typography
kind: do
tags: ["typography", "a11y", "css"]
links: ["zoom-200", "fluid-type-clamp"]
sources: ["https://www.w3.org/TR/WCAG22/#resize-text"]
---

## Правило
Задавай `font-size` в относительных единицах, чтобы текст рос до 200% без потерь.

## Почему
WCAG 1.4.4 требует увеличения текста до 200%.

## Хорошо
`font-size: 1.125rem`.

## Плохо
`font-size: 4vw` без границ или `user-scalable=no`.

## Как проверить
Увеличь шрифт браузера вдвое: ничего не обрезано.
