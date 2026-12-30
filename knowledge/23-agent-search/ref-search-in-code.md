---
id: ref-search-in-code
title: "Эталон поиска: откуда ошибка"
category: 23-agent-search
kind: reference
tags: ["reference", "search"]
links: ["code-find-by-error", "code-find-callers", "code-git-history"]
sources: []
---

## Вопрос
«Проверка базы пишет „битая ссылка“. Откуда это и когда появилось?»

## Ход
1. `rg -nF 'битая ссылка' knowledge` находит строку в `knowledge/validate.py`.
2. `rg -n -B1 'битая ссылка' knowledge/validate.py` показывает условие `if link not in seen`.
3. `git log -S'битая ссылка' --oneline -- knowledge/validate.py` называет коммит, добавивший проверку.

## Ответ
Ошибку печатает `knowledge/validate.py`, когда в `links` есть id, которого нет в базе. Источник: сама строка кода и коммит из шага 3.

## Как проверить
Команды повторяются в репозитории и дают те же места.
