---
id: code-git-history
title: "Когда и зачем: история git"
category: 23-agent-search
kind: do
tags: ["search", "code", "git"]
links: ["code-find-by-error", "agent-root-cause"]
sources: ["https://git-scm.com/book/en/v2/Git-Tools-Searching", "https://git-scm.com/docs/git-log", "https://git-scm.com/docs/git-blame"]
---

## Правило
`git log -S'строка'` где менялось число вхождений, `-G'regex'` где менялись строки, `-L:функция:файл` история функции, `git blame -L 10,20 файл`.

## Почему
Причина часто записана в коммите.

## Хорошо
`git log -S'categories.json' --oneline`.

## Плохо
Переписать странную строку, не узнав, почему она такая.

## Как проверить
Назван коммит, который её добавил.
