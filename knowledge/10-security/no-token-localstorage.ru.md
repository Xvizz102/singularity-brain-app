---
title: "Токены не в localStorage"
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
