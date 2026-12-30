---
id: code-narrow-scope
title: "Сужай по пути и типу"
category: 23-agent-search
kind: do
tags: ["search", "code"]
links: ["code-find-by-name", "code-stop-rule"]
sources: ["https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md"]
---

## Правило
`-g '*.md'`, `-t ts`, путь в конце; `-l` только имена файлов, `-c` счётчики.

## Почему
Тысяча строк выдачи съедает контекст.

## Хорошо
`rg -l 'kind: dont' knowledge -g '*.md'`.

## Плохо
`grep -r . /`.

## Как проверить
Выдача помещается на экран или сведена к списку файлов.
