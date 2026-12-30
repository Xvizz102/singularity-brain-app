---
title: "Именованные экспорты и const"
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
