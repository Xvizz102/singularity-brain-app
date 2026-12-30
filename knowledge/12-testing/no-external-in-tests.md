---
id: no-external-in-tests
title: "Не тестируй чужие сервисы"
category: 12-testing
kind: dont
tags: ["testing"]
links: ["isolated-tests"]
sources: ["https://playwright.dev/docs/best-practices"]
---

## Правило
Сторонние ответы мокай.

## Почему
Их сбой красит твой CI.

## Хорошо
`page.route` с ответом.

## Плохо
Тест ходит в настоящий платёжный API.

## Как проверить
Прогон без интернета.
