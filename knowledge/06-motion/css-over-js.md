---
id: css-over-js
title: "Сначала CSS-анимации"
category: 06-motion
kind: do
tags: ["motion", "performance"]
links: ["animate-transform-opacity"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/CSS_JavaScript_animation_performance"]
---

## Правило
CSS transitions/animations, JS через `requestAnimationFrame` только для сложного.

## Почему
Так советует MDN; rAF встаёт в фоновой вкладке, setInterval нет.

## Хорошо
`transition: opacity 150ms`.

## Плохо
`setInterval` двигает `style.left`.

## Как проверить
Поиск `setInterval` рядом со `style`.
