---
id: code-find-by-name
title: "По имени: сначала файлы, потом строки"
category: 23-agent-search
kind: do
tags: ["search", "code"]
links: ["code-narrow-scope", "code-find-callers"]
sources: ["https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md"]
---

## Правило
`rg --files | rg -i имя` для файлов, `rg -n 'имя'` для мест.

## Почему
Список дешевле чтения.

## Хорошо
`rg --files knowledge | rg -i login` находит `ref-login.md`.

## Плохо
Открывать папки по одной.

## Как проверить
Перед чтением есть список кандидатов.
