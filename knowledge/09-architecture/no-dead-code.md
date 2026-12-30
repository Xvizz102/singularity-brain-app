---
id: no-dead-code
title: "Не оставляй мёртвый код"
category: 09-architecture
kind: dont
tags: ["code", "ai-slop"]
links: ["small-changes"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Правило
Удаляй закомментированное, неиспользуемое и устаревшие TODO.

## Почему
git всё помнит.

## Хорошо
Старая функция удалена вместе с заменой.

## Плохо
`handleSubmitOld`, `handleSubmitV2`, `handleSubmitFinal`.

## Как проверить
`knip` или `ts-prune`, lint unused.
