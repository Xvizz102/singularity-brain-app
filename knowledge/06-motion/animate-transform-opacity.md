---
id: animate-transform-opacity
title: "Анимируй transform и opacity"
category: 06-motion
kind: do
tags: ["motion", "performance"]
links: ["no-layout-animation", "cls-reserve-space"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/CSS_JavaScript_animation_performance", "https://web.dev/articles/optimize-cls"]
---

## Правило
Не анимируй `top`, `left`, `width`, `height`, `margin`.

## Почему
Transform может идти мимо main thread и не вызывает сдвигов макета.

## Хорошо
`transform: translateY(8px)`.

## Плохо
`transition: all .3s` с изменением `height`.

## Как проверить
Performance панель: нет Layout на каждом кадре.
