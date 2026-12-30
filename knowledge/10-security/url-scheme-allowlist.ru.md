---
title: "В href только http и https"
---

## Правило
Проверяй схему пользовательских URL.

## Почему
`javascript:` выполняется по клику.

## Хорошо
`['http:','https:'].includes(new URL(u).protocol)`.

## Плохо
`<a href={user.website}>`.

## Как проверить
Введи `javascript:alert(1)`.
