---
id: kb-pick-tool
title: "Выбирай инструмент базы по вопросу"
category: 23-agent-search
kind: do
tags: ["search", "knowledge-base", "mcp"]
links: ["kb-run-brief", "kb-checklist-trap", "kb-cite-id"]
sources: ["https://modelcontextprotocol.io/specification/2025-06-18/server/tools"]
---

## Правило
Не знаешь разделы: `list_categories`. Ищешь правило: `search_knowledge`. Знаешь id: `get_note`. Перед сдачей: `get_checklist`.

## Почему
Поиск отдаёт только начало текста, полное правило лежит в `get_note`.

## Хорошо
`search_knowledge {"query":"CSRF"}`, затем `get_note {"id":"csrf-protection"}`.

## Плохо
Применить правило по первым 200 символам из выдачи.

## Как проверить
Каждое применённое правило прочитано через `get_note` или `brief`.
