---
id: rate-limit-login
title: "Тормози перебор по аккаунту"
category: 10-security
kind: do
tags: ["security", "auth"]
links: ["uniform-auth-errors"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html"]
---

## Правило
Счётчик неудач на аккаунт, растущая задержка.

## Почему
Лимит только по IP обходится ботнетом.

## Хорошо
Задержка удваивается.

## Плохо
Бесконечные попытки.

## Как проверить
20 неверных паролей подряд.
