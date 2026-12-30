---
id: no-narrating-comments
title: "Без комментариев-рассказов агента"
category: 09-architecture
kind: dont
tags: ["code", "ai-slop"]
links: ["comments-why", "no-dead-code"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Правило
Не оставляй «Now we...», «Updated to fix», разделители из `====`.

## Почему
Это переписка с заказчиком, а не документация.

## Хорошо
История в сообщении коммита.

## Плохо
`// ✅ FIXED: теперь всё работает`.

## Как проверить
grep по `FIXED|Updated|Now we`.
