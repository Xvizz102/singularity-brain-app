---
id: body-size-16
title: "Основной текст 16px и крупнее"
category: 03-typography
kind: do
tags: ["typography", "a11y"]
links: ["min-text-size", "type-scale"]
sources: []
---

## Правило
Для веба базовый текст от 1rem.

## Почему
Мельче читается с усилием, а поля меньше 16px вызывают зум в iOS Safari.

## Хорошо
`body { font-size: 1rem }`.

## Плохо
Абзацы 12px серым.

## Как проверить
Computed size у `p` и `input`.

## Источник
Эвристика или практика команды, первичным источником не подтверждена.
