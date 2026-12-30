---
id: size-classes
title: "Раскладка по классу ширины окна"
category: 02-layout
kind: do
tags: ["layout", "responsive"]
links: ["breakpoints", "reflow-320"]
sources: ["https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes"]
---

## Правило
Решай по ширине окна, а не по модели устройства: compact до 600dp, medium 600-840dp, expanded от 840dp.

## Почему
Окно меняется на лету: split screen, складные телефоны.

## Хорошо
В compact нижняя навигация, в expanded боковая.

## Плохо
`if (isTablet)` по названию устройства.

## Как проверить
Растяни окно от узкого к широкому и смотри, переключается ли раскладка.
