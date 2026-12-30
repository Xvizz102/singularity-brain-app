---
id: font-loading
title: "Шрифты в WOFF2 с font-display"
category: 03-typography
kind: do
tags: ["typography", "performance"]
links: ["cls-reserve-space", "two-fonts-max"]
sources: ["https://web.dev/articles/font-best-practices"]
---

## Правило
WOFF2, сабсеттинг, `font-display: swap` или `optional`, `size-adjust` для фолбэка.

## Почему
По умолчанию браузер может скрывать текст до 3 секунд.

## Хорошо
`@font-face { font-display: optional }`.

## Плохо
TTF на 800 КБ без `font-display`.

## Как проверить
Throttling в DevTools: текст виден сразу.
