---
id: code-find-by-error
title: "По ошибке: ищи неизменяемую часть"
category: 23-agent-search
kind: do
tags: ["search", "code", "debug"]
links: ["agent-root-cause"]
sources: ["https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md"]
---

## Правило
Выкинь пути, числа и имена, ищи постоянный кусок с `-F`.

## Почему
Текст собирается из шаблона, целиком в коде его нет.

## Хорошо
`rg -nF 'битая ссылка' knowledge/validate.py`.

## Плохо
Искать всю строку лога с путём и номером.

## Как проверить
Найдено место, где сообщение формируется.
