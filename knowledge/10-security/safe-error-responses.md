---
id: safe-error-responses
title: "Наружу общий текст и id ошибки"
category: 10-security
kind: do
tags: ["security", "errors"]
links: ["no-swallowed-errors", "no-sensitive-logs"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html"]
---

## Правило
Stack trace только в лог; debug в проде выключен.

## Почему
Трейс рассказывает устройство системы.

## Хорошо
`{"error":"internal","ref":"a1b2"}`.

## Плохо
Текст SQL-ошибки в ответе.

## Как проверить
Вызови 500 на проде-подобном стенде.
