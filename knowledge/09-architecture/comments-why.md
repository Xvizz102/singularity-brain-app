---
id: comments-why
title: "Комментарий объясняет почему"
category: 09-architecture
kind: do
tags: ["code"]
links: ["no-narrating-comments"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Правило
Причины, ограничения, ссылки; не пересказ строки.

## Почему
Что делает код, видно из кода.

## Хорошо
`// API отдаёт секунды, а не мс`.

## Плохо
`// увеличиваем i на 1`.

## Как проверить
Удали комментарий: потерялось ли что-то.
