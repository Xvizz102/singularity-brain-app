---
id: web-package-search
title: "Пакет проверяй через реестр"
category: 23-agent-search
kind: do
tags: ["search", "web", "packages"]
links: ["verify-dependency-exists", "web-official-docs"]
sources: ["https://docs.npmjs.com/cli/v11/commands/npm-view"]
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
