---
id: config-in-env
title: "Конфиг вне кода"
category: 09-architecture
kind: do
tags: ["code", "config"]
links: ["no-secrets-in-repo"]
sources: ["https://12factor.net/config"]
---

## Правило
Всё, что различается между окружениями, из переменных окружения.

## Почему
Тест Twelve-Factor: можно ли открыть репозиторий прямо сейчас.

## Хорошо
`process.env.DATABASE_URL`.

## Плохо
Адрес прод-базы в коде.

## Как проверить
grep по `http://`, `key`, `password`.
