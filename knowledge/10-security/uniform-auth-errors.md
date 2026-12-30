---
id: uniform-auth-errors
title: "Одна ошибка входа на все случаи"
category: 10-security
kind: do
tags: ["security", "auth"]
links: ["rate-limit-login"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html"]
---

## Правило
Одинаковый текст и код ответа для неверного логина и пароля.

## Почему
Иначе перебирают существующие аккаунты.

## Хорошо
«Неверный логин или пароль».

## Плохо
«Такого пользователя нет».

## Как проверить
Сравни ответы для двух случаев.
