---
id: rotate-leaked-secret
title: "Утёк секрет: отзывай"
category: 10-security
kind: do
tags: ["security", "secrets"]
links: ["no-secrets-in-repo"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html"]
---

## Правило
Сначала revoke, потом новый, потом чистка.

## Почему
Удаление коммита не отменяет копии.

## Хорошо
Ключ отозван за минуты.

## Плохо
`git commit -m "remove key"`.

## Как проверить
Старый ключ возвращает 401.
