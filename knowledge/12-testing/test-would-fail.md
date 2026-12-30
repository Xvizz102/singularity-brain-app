---
id: test-would-fail
title: "Тест обязан уметь падать"
category: 12-testing
kind: do
tags: ["testing"]
links: ["test-bug-first", "no-tautological-tests"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Правило
Сломай код и убедись, что тест красный.

## Почему
Зелёный всегда ничего не проверяет.

## Хорошо
Убрал проверку, тест упал.

## Плохо
Тест без assert.

## Как проверить
Инвертируй условие вручную.
