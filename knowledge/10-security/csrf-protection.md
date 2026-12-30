---
id: csrf-protection
title: "CSRF-защита фреймворка"
category: 10-security
kind: do
tags: ["security", "csrf"]
links: ["session-cookies"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html"]
---

## Правило
Включи встроенную; изменяющие методы не GET.

## Почему
Чужой сайт шлёт запрос с cookie жертвы.

## Хорошо
POST с токеном и SameSite.

## Плохо
`GET /delete?id=5`.

## Как проверить
Отправь форму с другого origin.
