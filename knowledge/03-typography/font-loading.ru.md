---
title: "Шрифты в WOFF2 с font-display"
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
