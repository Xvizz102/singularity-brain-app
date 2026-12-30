---
title: "Пакет проверяй через реестр"
---

## Правило
`npm view имя version time.modified repository.url homepage`.

## Почему
Показывает, жив ли пакет и чей он.

## Хорошо
`npm view zod version repository.url`.

## Плохо
`npm i` по имени из памяти.

## Как проверить
Репозиторий из реестра существует и совпадает с ожидаемым.
