---
id: ts-indexed-access
title: "Включи noUncheckedIndexedAccess"
category: 09-architecture
kind: do
tags: ["code", "typescript"]
links: ["ts-strict"]
sources: ["https://www.typescriptlang.org/tsconfig/"]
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
