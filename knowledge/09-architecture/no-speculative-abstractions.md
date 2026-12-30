---
id: no-speculative-abstractions
title: "Не строй на будущее"
category: 09-architecture
kind: dont
tags: ["code", "ai-slop"]
links: ["no-feature-creep", "module-boundaries"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Правило
Абстракция появляется, когда есть второе применение.

## Почему
Over-engineering читать дороже, чем дописать позже.

## Хорошо
Функция.

## Плохо
`AbstractUserServiceFactory` с одной реализацией.

## Как проверить
У интерфейса меньше двух реализаций и нет теста-подмены: убрать.
