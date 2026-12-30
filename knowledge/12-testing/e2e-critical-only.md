---
id: e2e-critical-only
title: "E2E на главные сценарии"
category: 12-testing
kind: do
tags: ["testing", "e2e"]
links: ["test-pyramid", "isolated-tests"]
sources: ["https://martinfowler.com/articles/practical-test-pyramid.html"]
---

## Правило
Вход, покупка, сохранение; края ниже.

## Почему
Высокоуровневый дубль только замедляет.

## Хорошо
5 сценариев.

## Плохо
300 браузерных тестов валидации.

## Как проверить
Нет e2e, повторяющих unit.
