---
id: csp-strict
title: "Content-Security-Policy на всех ответах"
category: 10-security
kind: do
tags: ["security", "xss", "headers"]
links: ["no-innerhtml"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html"]
---

## Правило
Nonce с `strict-dynamic`, `object-src 'none'`, `base-uri 'none'`.

## Почему
Вторая линия против XSS.

## Хорошо
Сначала `Report-Only`, потом включить.

## Плохо
`script-src * 'unsafe-inline' 'unsafe-eval'`.

## Как проверить
Посмотри заголовок ответа.
