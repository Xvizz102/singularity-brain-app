---
id: password-hashing
title: "Пароли через Argon2id"
category: 10-security
kind: do
tags: ["security", "auth"]
links: ["auth-password-rules"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html"]
---

## Правило
Минимум m=19456 (19 MiB), t=2, p=1; не SHA-256.

## Почему
Быстрые хэши перебираются.

## Хорошо
`argon2id` с этими параметрами.

## Плохо
`sha256(password)`.

## Как проверить
Префикс хэша `$argon2id$` и параметры.
