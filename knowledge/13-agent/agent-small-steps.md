---
id: agent-small-steps
title: "Шаги, после каждого из которых всё собирается"
category: 13-agent
kind: do
tags: ["agent"]
links: ["small-changes"]
sources: ["https://google.github.io/eng-practices/review/developer/small-cls.html"]
---

## Правило
Изменил, проверил, дальше.

## Почему
Легко найти, что сломало.

## Хорошо
Миграция по одному модулю.

## Плохо
30 файлов и первая сборка в конце.

## Как проверить
Каждый коммит проходит CI.
