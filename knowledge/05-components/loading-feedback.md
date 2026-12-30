---
id: loading-feedback
title: "Отклик на действие за 100 мс"
category: 05-components
kind: do
tags: ["components", "states", "performance"]
links: ["skeleton-vs-spinner", "status-messages"]
sources: ["https://www.nngroup.com/articles/response-times-3-important-limits/"]
---

## Правило
Нажатие подтверждается в пределах 0.1 s; дольше 1 s показывай, что идёт работа; дольше 10 s прогресс и отмена.

## Почему
Это три порога восприятия по Nielsen.

## Хорошо
Кнопка сразу в нажатом состоянии, потом спиннер.

## Плохо
Тишина 3 секунды, пользователь жмёт ещё раз.

## Как проверить
Throttling Slow 4G и прокликай.
