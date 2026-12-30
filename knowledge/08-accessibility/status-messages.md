---
id: status-messages
title: "Объявляй статусы без смены фокуса"
category: 08-accessibility
kind: do
tags: ["a11y"]
links: ["loading-feedback"]
sources: ["https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html"]
---

## Правило
Результат через `role="status"`, срочную ошибку `role="alert"`.

## Почему
WCAG 4.1.3.

## Хорошо
«Найдено 5 результатов» в `role=status`.

## Плохо
Тост, который слышно только глазами.

## Как проверить
NVDA или VoiceOver: статус озвучен.
