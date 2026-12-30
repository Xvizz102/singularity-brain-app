---
id: lcp-image-priority
title: "LCP-картинку грузи первой"
category: 11-performance
kind: do
tags: ["performance", "images"]
links: ["lcp-25", "lazy-below-fold"]
sources: ["https://web.dev/articles/optimize-lcp"]
---

## Правило
Обычный `img` в HTML с `fetchpriority="high"`, не lazy.

## Почему
Из CSS или JS браузер узнаёт о ней поздно.

## Хорошо
`<img src="hero.webp" fetchpriority="high">`.

## Плохо
`data-src` и lazy на hero.

## Как проверить
Waterfall: hero стартует сразу.
