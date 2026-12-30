---
id: named-exports
title: "Именованные экспорты и const"
category: 09-architecture
kind: do
tags: ["code", "typescript"]
links: ["consistent-style"]
sources: ["https://google.github.io/styleguide/tsguide.html"]
---

## Правило
`export function`, `const` по умолчанию, без `var`.

## Почему
Так требует Google TS Style; имя не расползается при импорте.

## Хорошо
`export const parse = ...`.

## Плохо
`export default` и `var`.

## Как проверить
ESLint `no-var`, `prefer-const`, `import/no-default-export`.
