---
id: session-cookies
title: "Cookie сессии с флагами"
category: 10-security
kind: do
tags: ["security", "auth"]
links: ["csrf-protection", "no-token-localstorage"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html"]
---

## Правило
`Secure`, `HttpOnly`, `SameSite=Lax/Strict`, префикс `__Host-`.

## Почему
Скрипт не прочтёт, по http не уйдёт.

## Хорошо
`Set-Cookie: __Host-sid=...; Secure; HttpOnly; SameSite=Lax; Path=/`.

## Плохо
Cookie без флагов.

## Как проверить
DevTools, Application, Cookies.
