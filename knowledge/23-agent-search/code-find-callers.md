---
id: code-find-callers
title: "Перед правкой найди все вызовы"
category: 23-agent-search
kind: do
tags: ["search", "code"]
links: ["code-find-by-name", "small-changes"]
sources: ["https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md", "https://docs.github.com/en/search-github/github-code-search/understanding-github-code-search-syntax"]
---

## Правило
`rg -nF 'имя('` и `rg -n -w 'имя'` по всему репозиторию, включая тесты и конфиги.

## Почему
Пропущенный вызов ломается после мержа.

## Хорошо
`rg -nF 'loadKnowledge(' src tests scripts`.

## Плохо
Поменять сигнатуру, посмотрев один файл.

## Как проверить
Число найденных мест совпадает с числом проверенных.
