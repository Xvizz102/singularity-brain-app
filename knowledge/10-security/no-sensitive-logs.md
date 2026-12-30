---
id: no-sensitive-logs
title: "Не логируй пароли и токены"
category: 10-security
kind: dont
tags: ["security", "logging"]
links: ["safe-error-responses"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html"]
---

## Правило
Ни паролей, ни токенов, ни id сессий, ни карт.

## Почему
Логи читают многие и хранят долго.

## Хорошо
`user=42 login=fail`.

## Плохо
`log(req.body)` на логине.

## Как проверить
grep логов тестового входа.
