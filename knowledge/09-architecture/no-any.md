---
id: no-any
title: "Не глуши типы any, as и ts-ignore"
category: 09-architecture
kind: dont
tags: ["code", "typescript", "ai-slop"]
links: ["ts-strict", "validate-input-boundary"]
sources: ["https://google.github.io/styleguide/tsguide.html"]
---

## Правило
`unknown` плюс проверка; `as` и `!` только с объяснением.

## Почему
Заглушенный тип возвращается падением.

## Хорошо
`if (isUser(data))`.

## Плохо
`(data as any).user!.name`.

## Как проверить
`grep -rnE ": any|as any|@ts-ignore" src`.
