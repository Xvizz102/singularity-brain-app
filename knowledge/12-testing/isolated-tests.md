---
id: isolated-tests
title: "Тесты не зависят друг от друга"
category: 12-testing
kind: do
tags: ["testing"]
links: ["no-external-in-tests"]
sources: ["https://playwright.dev/docs/best-practices"]
---

## Правило
Каждый готовит своё состояние.

## Почему
Порядок и параллель ломают зависимые.

## Хорошо
`beforeEach` создаёт пользователя.

## Плохо
Второй тест ждёт данные первого.

## Как проверить
Запусти один тест и в случайном порядке.
