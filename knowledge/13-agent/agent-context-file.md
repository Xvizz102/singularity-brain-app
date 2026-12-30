---
id: agent-context-file
title: "Короткий CLAUDE.md"
category: 13-agent
kind: do
tags: ["agent", "docs"]
links: ["agent-follow-conventions"]
sources: ["https://code.claude.com/docs/en/best-practices"]
---

## Правило
Только то, чего не понять из кода: команды, ловушки; меньше 200 строк.

## Почему
Длинный файл перестают соблюдать.

## Хорошо
«Тесты: `make t`. Не трогать `gen/`».

## Плохо
Пересказ всей структуры папок.

## Как проверить
Для каждой строки: понял бы агент это сам.
