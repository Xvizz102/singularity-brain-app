---
id: least-privilege-db
title: "Приложению минимум прав в БД"
category: 10-security
kind: do
tags: ["security"]
links: ["parameterized-queries"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html"]
---

## Правило
Отдельный пользователь на приложение без DBA.

## Почему
Ограничивает ущерб от дыры.

## Хорошо
Только SELECT/INSERT нужных таблиц.

## Плохо
Подключение под `postgres`.

## Как проверить
Посмотри гранты.
