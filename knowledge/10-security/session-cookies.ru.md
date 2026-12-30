---
title: "Cookie сессии с флагами"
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
