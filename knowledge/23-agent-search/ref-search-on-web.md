---
id: ref-search-on-web
title: "Эталон поиска: факт из интернета"
category: 23-agent-search
kind: reference
tags: ["reference", "search"]
links: ["web-operators", "web-primary-source", "web-two-sources", "search-read-page"]
sources: ["https://www.w3.org/TR/WCAG22/#target-size-minimum", "https://developer.apple.com/design/human-interface-guidelines/game-controls"]
---

## Вопрос
«Какого размера делать цель нажатия?»

## Ход
1. Запрос `WCAG 2.2 target size minimum site:w3.org`.
2. Открыть критерий 2.5.8, а не читать сниппет: 24x24 CSS px, есть исключения; 44x44 это 2.5.5, уровень AAA.
3. Второй независимый источник для игр: Apple HIG Game controls, 44x44 pt для частых кнопок.

## Ответ
Минимум для веба 24x24 CSS px (https://www.w3.org/TR/WCAG22/#target-size-minimum), для частых игровых кнопок на телефоне 44x44 pt (https://developer.apple.com/design/human-interface-guidelines/game-controls). Это разные требования, не подменяй одно другим.

## Как проверить
Обе ссылки открываются и содержат названные числа.
