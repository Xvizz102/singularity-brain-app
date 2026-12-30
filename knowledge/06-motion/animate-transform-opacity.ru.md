---
title: "Анимируй transform и opacity"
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
