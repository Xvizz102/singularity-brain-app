---
id: dark-mode
title: "Тёмная тема из настроек системы"
category: 04-color
kind: do
tags: ["color", "css"]
links: ["semantic-tokens", "text-contrast"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-color-scheme"]
---

## Правило
Используй `prefers-color-scheme` и свойство `color-scheme`, переключай токены, контраст проверяй отдельно.

## Почему
Пользователь уже выбрал тему.

## Хорошо
`:root { color-scheme: light dark }`.

## Плохо
Инверсия фильтром или только белый фон.

## Как проверить
Переключи тему ОС и пройди все экраны, включая формы.
