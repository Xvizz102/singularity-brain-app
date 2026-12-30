---
id: semantic-tokens
title: "Цвета через семантические токены"
category: 04-color
kind: do
tags: ["color", "tokens"]
links: ["design-tokens", "dark-mode"]
sources: []
---

## Правило
Компоненты ссылаются на `--color-danger`, а не на hex.

## Почему
Тема и правки меняются в одном месте.

## Хорошо
`color: var(--text-muted)`.

## Плохо
14 разных серых в hex по файлам.

## Как проверить
`grep -rE "#[0-9a-fA-F]{3,6}" src/components`.

## Источник
Эвристика или практика команды, первичным источником не подтверждена.
