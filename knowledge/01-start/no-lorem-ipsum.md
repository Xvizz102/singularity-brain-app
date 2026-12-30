---
id: no-lorem-ipsum
title: "Не оставляй lorem ipsum и заглушки"
category: 01-start
kind: dont
tags: ["start", "ai-slop"]
links: ["real-content-first", "no-fake-social-proof"]
sources: []
---

## Правило
В готовом результате нет lorem ipsum, «Feature 1», пустых `href="#"`.

## Почему
Это самый заметный признак, что экран никто не читал.

## Хорошо
«Отчёты приходят по понедельникам в 9:00».

## Плохо
«Lorem ipsum dolor sit amet», кнопка с `href="#"`.

## Как проверить
`grep -riE "lorem|href=\"#\"|Feature [0-9]" src`.

## Источник
Эвристика или практика команды, первичным источником не подтверждена.
