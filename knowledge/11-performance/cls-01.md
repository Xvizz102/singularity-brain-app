---
id: cls-01
title: "CLS не больше 0.1"
category: 11-performance
kind: do
tags: ["performance", "web-vitals"]
links: ["cls-reserve-space"]
sources: ["https://web.dev/articles/vitals", "https://web.dev/articles/optimize-cls"]
---

## Правило
p75; выше 0.25 плохо.

## Почему
Прыгающая страница ведёт к промахам.

## Хорошо
Всё место зарезервировано.

## Плохо
Баннер вставился сверху.

## Как проверить
DevTools, Layout shifts.
