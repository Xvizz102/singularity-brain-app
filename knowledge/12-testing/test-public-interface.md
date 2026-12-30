---
id: test-public-interface
title: "Тестируй поведение, не внутренности"
category: 12-testing
kind: do
tags: ["testing"]
links: ["module-boundaries", "test-pyramid"]
sources: ["https://martinfowler.com/articles/practical-test-pyramid.html"]
---

## Правило
Только публичный интерфейс.

## Почему
Тесты приватного ломаются при рефакторинге.

## Хорошо
`cart.total()`.

## Плохо
`cart._recalcCache`.

## Как проверить
Рефакторинг без изменения поведения не красит тесты.
