---
id: no-gray-on-gray
title: "Не делай бледный текст на бледном фоне"
category: 04-color
kind: dont
tags: ["color", "ai-slop", "a11y"]
links: ["text-contrast"]
sources: ["https://www.w3.org/TR/WCAG22/#contrast-minimum"]
---

## Правило
«Элегантный» светло-серый всё равно обязан дать 4.5:1.

## Почему
Нечитаемо на солнце и слабом зрении.

## Хорошо
Вторичный текст `#57606a` на белом.

## Плохо
`#b0b0b0` на `#f7f7f7`.

## Как проверить
axe или Lighthouse: contrast.
