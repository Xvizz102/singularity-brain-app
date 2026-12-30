---
id: web-operators
title: "Операторы: кавычки, site:, минус, даты"
category: 23-agent-search
kind: do
tags: ["search", "web"]
links: ["web-phrase-query", "web-check-date"]
sources: ["https://support.google.com/websearch/answer/2466433?hl=en"]
---

## Правило
`"точная фраза"`, `site:домен`, `-слово`, `filetype:pdf`, `after:2026-01-01`; без пробела после двоеточия.

## Почему
Отсекают шум до чтения.

## Хорошо
`site:developer.mozilla.org "prefers-reduced-motion"`.

## Плохо
`site: developer.mozilla.org motion`.

## Как проверить
Операторы работают не во всех поисковых инструментах: проверь, что домены в выдаче те.
