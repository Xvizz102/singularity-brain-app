---
title: "Только параметризованные запросы"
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
