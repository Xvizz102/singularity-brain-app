---
id: no-token-localstorage
title: "Токены не в localStorage"
category: 10-security
kind: dont
tags: ["security", "auth"]
links: ["session-cookies"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html"]
---

## Правило
Сессионные токены не в localStorage и sessionStorage.

## Почему
Любой XSS их читает.

## Хорошо
HttpOnly cookie.

## Плохо
`localStorage.setItem('token', t)`.

## Как проверить
grep `localStorage` рядом с `token`.
