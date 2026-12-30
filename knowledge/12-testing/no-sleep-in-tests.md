---
id: no-sleep-in-tests
title: "Без sleep в тестах"
category: 12-testing
kind: dont
tags: ["testing", "ai-slop"]
links: ["e2e-web-first"]
sources: ["https://playwright.dev/docs/best-practices"]
---

## Правило
Жди условие, а не время.

## Почему
Медленно и всё равно флачит.

## Хорошо
Ожидание текста.

## Плохо
`waitForTimeout(3000)`.

## Как проверить
grep `waitForTimeout|sleep`.
