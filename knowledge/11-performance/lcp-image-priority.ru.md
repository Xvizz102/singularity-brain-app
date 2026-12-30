---
title: "LCP-картинку грузи первой"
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
