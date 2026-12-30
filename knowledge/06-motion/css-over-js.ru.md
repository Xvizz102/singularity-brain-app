---
title: "Сначала CSS-анимации"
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
