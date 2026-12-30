---
id: auth-password-rules
title: "Пароль: длина, а не спецсимволы"
category: 10-security
kind: do
tags: ["security", "auth"]
links: ["accessible-auth", "password-hashing"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html"]
---

## Правило
Минимум 15 символов без MFA, 8 с MFA; максимум не меньше 64; без правил состава.

## Почему
OWASP Authentication.

## Хорошо
Принимается фраза с пробелами.

## Плохо
«8-12 символов, цифра и заглавная».

## Как проверить
Попробуй 64 символа и юникод.
