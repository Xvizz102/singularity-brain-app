---
id: validate-input-boundary
title: "Разбирай данные на границе"
category: 09-architecture
kind: do
tags: ["code", "security"]
links: ["validate-server-side", "no-any"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html"]
---

## Правило
Всё извне проходит схему; при провале отклоняется целиком.

## Почему
Внутри код может доверять типам.

## Хорошо
`const order = OrderSchema.parse(body)`.

## Плохо
`const order = body as Order`.

## Как проверить
Пошли мусор в каждый вход.
