---
id: fluid-type-clamp
title: "clamp() для текста: MAX не больше 2.5 MIN"
category: 03-typography
kind: do
tags: ["typography", "css", "responsive"]
links: ["relative-units"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/CSS/clamp", "https://www.smashingmagazine.com/2023/11/addressing-accessibility-concerns-fluid-type/"]
---

## Правило
В `clamp(MIN, VAL, MAX)` задавай MIN и MAX в rem, MAX не больше 2.5 × MIN.

## Почему
Так текст проходит WCAG 1.4.4 (200%) в современных браузерах (Smashing Magazine). MDN добавляет встречный совет: если хочешь, чтобы диапазон сам доходил до 200%, MAX не меньше 2 × MIN.

## Хорошо
`clamp(1rem, 0.8rem + 1vw, 2rem)`.

## Плохо
`clamp(1rem, 5vw, 4rem)`: потолок в 4 раза выше пола.

## Как проверить
MAX / MIN ≤ 2.5, и при зуме 200% текст вырастает вдвое.
