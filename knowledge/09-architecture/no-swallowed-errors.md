---
id: no-swallowed-errors
title: "Не глотай ошибки"
category: 09-architecture
kind: dont
tags: ["code", "ai-slop", "errors"]
links: ["safe-error-responses", "no-fake-fallback"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html"]
---

## Правило
`catch` либо обрабатывает, либо пробрасывает и логирует.

## Почему
Тихий сбой найдёт пользователь.

## Хорошо
`catch (e) { log.error(e); showRetry() }`.

## Плохо
`catch {}`.

## Как проверить
ESLint `no-empty`, поиск пустых catch.
