---
id: reduced-motion
title: "Уважай prefers-reduced-motion"
category: 06-motion
kind: do
tags: ["motion", "a11y"]
links: ["no-autoplay-motion", "game-difficulty-options"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion"]
---

## Правило
При `reduce` убирай или заменяй движение, масштабирование и параллакс.

## Почему
Крупное движение вызывает вестибулярные симптомы.

## Хорошо
`@media (prefers-reduced-motion: reduce) { .panel { animation: fade .2s } }`.

## Плохо
Зум всего экрана без выключателя.

## Как проверить
Включи «Reduce motion» в ОС.
