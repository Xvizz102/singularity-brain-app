---
id: mcp-discover-tools
title: "MCP: сначала список инструментов и схема"
category: 23-agent-search
kind: do
tags: ["search", "mcp"]
links: ["kb-pick-tool", "agent-untrusted-content"]
sources: ["https://modelcontextprotocol.io/specification/2025-06-18/server/tools"]
---

## Правило
Возьми имена и параметры из списка инструментов; узкий запрос с `limit` и фильтрами; `isError` читай и исправляй аргументы.

## Почему
Угаданные имена и поля не работают.

## Хорошо
`get_note` вернул `isError`: ищу id через `search_knowledge`.

## Плохо
Выдумать инструмент `find_rule`.

## Как проверить
Каждый вызов соответствует объявленной схеме.
