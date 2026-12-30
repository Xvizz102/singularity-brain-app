---
title: "Не глуши типы any, as и ts-ignore"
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
