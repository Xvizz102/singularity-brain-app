---
id: parameterized-queries
title: "Только параметризованные запросы"
category: 10-security
kind: do
tags: ["security", "injection"]
links: ["validate-input-boundary"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html"]
---

## Правило
Значения биндятся; имена колонок и ASC/DESC из allowlist.

## Почему
Конкатенация это SQL injection.

## Хорошо
`db.query('select * from u where id=$1',[id])`.

## Плохо
``db.query(`... where id=${id}`)``.

## Как проверить
grep по шаблонным строкам с SELECT.
