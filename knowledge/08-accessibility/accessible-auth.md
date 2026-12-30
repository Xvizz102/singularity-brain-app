---
id: accessible-auth
title: "Разрешай вставку пароля и кода"
category: 08-accessibility
kind: do
tags: ["a11y", "auth"]
links: ["autocomplete-tokens", "auth-password-rules"]
sources: ["https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html"]
---

## Правило
Не блокируй paste и менеджеры паролей; не требуй переписывать код.

## Почему
WCAG 3.3.8.

## Хорошо
Одно поле кода с `autocomplete="one-time-code"`.

## Плохо
`onpaste="return false"`.

## Как проверить
Вставь пароль из менеджера.
