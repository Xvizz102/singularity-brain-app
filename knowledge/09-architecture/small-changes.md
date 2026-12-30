---
id: small-changes
title: "Маленький самодостаточный дифф"
category: 09-architecture
kind: do
tags: ["code", "process"]
links: ["review-looks-for", "agent-small-steps"]
sources: ["https://google.github.io/eng-practices/review/developer/small-cls.html"]
---

## Правило
Одно изменение за раз; около 100 строк нормально, 1000 обычно слишком.

## Почему
Маленькое ревьюят внимательно и откатывают без боли.

## Хорошо
Отдельно рефакторинг, отдельно фича.

## Плохо
40 файлов «поправил всё».

## Как проверить
`git diff --stat`.
