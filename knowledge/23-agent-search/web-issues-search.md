---
id: web-issues-search
title: "Ошибку библиотеки ищи в issues"
category: 23-agent-search
kind: do
tags: ["search", "web", "github"]
links: ["code-find-by-error"]
sources: ["https://docs.github.com/en/search-github/searching-on-github/searching-issues-and-pull-requests"]
---

## Правило
`repo:автор/проект is:issue in:title,body "кусок ошибки"`, смотри и закрытые.

## Почему
Закрытая задача часто содержит исправленную версию.

## Хорошо
`repo:microsoft/playwright is:issue "Executable doesn't exist"`.

## Плохо
Завести дубликат не поискав.

## Как проверить
Прочитаны конец обсуждения и версия с исправлением.
