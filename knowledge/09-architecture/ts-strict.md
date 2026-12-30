---
id: ts-strict
title: "TypeScript в strict"
category: 09-architecture
kind: do
tags: ["code", "typescript"]
links: ["no-any", "ts-indexed-access"]
sources: ["https://www.typescriptlang.org/tsconfig/"]
---

## Правило
`"strict": true` в tsconfig и `tsc --noEmit` в CI.

## Почему
Ловит null и неявный any до запуска.

## Хорошо
`"strict": true`.

## Плохо
`"strict": false` «временно».

## Как проверить
`npx tsc --showConfig | grep strict`.
