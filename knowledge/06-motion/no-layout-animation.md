---
id: no-layout-animation
title: "Не двигай макет по hover"
category: 06-motion
kind: dont
tags: ["motion", "performance"]
links: ["animate-transform-opacity"]
sources: ["https://web.dev/articles/optimize-cls"]
---

## Правило
Изменения макета анимируй только в ответ на тап или клавишу, не на наведение.

## Почему
Соседи прыгают и растёт CLS.

## Хорошо
Hover меняет цвет или `transform`.

## Плохо
Карточка растёт по высоте и толкает сетку.

## Как проверить
Наведи мышь: соседи неподвижны.
