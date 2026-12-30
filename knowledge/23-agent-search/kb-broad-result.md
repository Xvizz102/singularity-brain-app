---
id: kb-broad-result
title: "Широкая выдача: сужай фильтром"
category: 23-agent-search
kind: do
tags: ["search", "knowledge-base"]
links: ["kb-task-to-query"]
sources: []
---

## Правило
Добавь `category` или `kind`, уменьши `limit` (по умолчанию 10, максимум 30).

## Почему
Двадцать заметок никто не применит.

## Хорошо
`{"query":"форма входа","kind":"reference","limit":3}` даёт `ref-search-in-base`, `ref-form`, `ref-login`.

## Плохо
`limit: 30` и читать всё.

## Как проверить
В работу взято не больше нескольких самых близких.

## Источник
Эвристика или практика команды, первичным источником не подтверждена.
