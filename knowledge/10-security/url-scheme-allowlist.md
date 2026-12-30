---
id: url-scheme-allowlist
title: "В href только http и https"
category: 10-security
kind: do
tags: ["security", "xss"]
links: ["no-innerhtml"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html"]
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
