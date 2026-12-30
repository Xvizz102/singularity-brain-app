---
title: "TypeScript в strict"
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
