---
id: agent-self-review
title: "Перечитай свой дифф"
category: 13-agent
kind: do
tags: ["agent", "review"]
links: ["review-looks-for", "agent-fresh-reviewer"]
sources: []
---

## Правило
До отчёта пройди `git diff` целиком.

## Почему
Ловит отладочный мусор и случайные файлы.

## Хорошо
Убрал `console.log`.

## Плохо
В PR попал `.env`.

## Как проверить
`git status` и `git diff` перед коммитом.

## Источник
Эвристика или практика команды, первичным источником не подтверждена.
