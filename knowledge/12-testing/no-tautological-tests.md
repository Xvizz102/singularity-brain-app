---
id: no-tautological-tests
title: "Тест не повторяет реализацию"
category: 12-testing
kind: dont
tags: ["testing", "ai-slop"]
links: ["test-would-fail"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Правило
Ожидаемое значение задано руками, а не той же формулой.

## Почему
Ошибка копируется в обе стороны.

## Хорошо
`expect(vat(100)).toBe(19)`.

## Плохо
`expect(vat(x)).toBe(x*RATE)`.

## Как проверить
В assert нет вызова проверяемой логики.
