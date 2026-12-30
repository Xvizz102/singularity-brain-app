---
id: test-integration-boundaries
title: "Интеграционные тесты на стыках"
category: 12-testing
kind: do
tags: ["testing"]
links: ["test-pyramid"]
sources: ["https://martinfowler.com/articles/practical-test-pyramid.html"]
---

## Правило
Везде, где сериализация: API, БД, очереди, файлы. Не на проде.

## Почему
Моки не видят настоящий формат.

## Хорошо
Тест с настоящей БД в контейнере.

## Плохо
БД всегда замокана.

## Как проверить
У каждого стыка есть тест.
