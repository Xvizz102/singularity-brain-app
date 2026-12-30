---
title: "Content-Security-Policy на всех ответах"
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
