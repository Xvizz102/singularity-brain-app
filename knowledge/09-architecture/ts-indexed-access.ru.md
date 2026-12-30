---
title: "Включи noUncheckedIndexedAccess"
---

## Правило
В strict не входит, включается отдельно.

## Почему
Чтение по ключу честно даёт `T | undefined`.

## Хорошо
`const x = map[key] ?? fallback`.

## Плохо
`map[key].name` без проверки.

## Как проверить
Флаг есть в tsconfig.
