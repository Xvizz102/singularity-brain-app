---
id: test-pyramid
title: "Много unit, мало e2e"
category: 12-testing
kind: do
tags: ["testing"]
links: ["test-public-interface", "e2e-critical-only"]
sources: ["https://martinfowler.com/articles/practical-test-pyramid.html"]
---

## Правило
Быстрых мелких больше всего, сквозных единицы.

## Почему
E2E медленные и хрупкие.

## Хорошо
Правила расчёта в unit.

## Плохо
Каждая ветка через браузер.

## Как проверить
Время прогона и соотношение файлов.
