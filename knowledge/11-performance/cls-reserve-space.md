---
id: cls-reserve-space
title: "Резервируй место"
category: 11-performance
kind: do
tags: ["performance", "layout"]
links: ["cls-01", "font-loading"]
sources: ["https://web.dev/articles/optimize-cls", "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img"]
---

## Правило
`width`/`height` или `aspect-ratio` картинкам, `min-height` встраиваемым блокам.

## Почему
Иначе контент уезжает после загрузки.

## Хорошо
`<img width="800" height="450">`.

## Плохо
`img` без размеров.

## Как проверить
Медленная сеть, смотри прыжки.
