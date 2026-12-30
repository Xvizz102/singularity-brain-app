---
id: lockfile
title: "Lockfile в репозитории"
category: 10-security
kind: do
tags: ["security", "supply-chain"]
links: ["verify-dependency-exists"]
sources: []
---

## Правило
Коммить lockfile, в CI `npm ci`.

## Почему
Сборка берёт те же версии.

## Хорошо
`npm ci`.

## Плохо
`npm install` без lock.

## Как проверить
CI падает при расхождении.

## Источник
Эвристика или практика команды, первичным источником не подтверждена.
