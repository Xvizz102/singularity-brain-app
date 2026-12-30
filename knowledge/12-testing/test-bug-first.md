---
id: test-bug-first
title: "Баг сначала в тесте"
category: 12-testing
kind: do
tags: ["testing", "debug"]
links: ["test-would-fail", "agent-root-cause"]
sources: ["https://martinfowler.com/articles/practical-test-pyramid.html"]
---

## Правило
Воспроизведи тестом низкого уровня, потом чини.

## Почему
Доказывает причину и не даёт вернуться.

## Хорошо
Красный тест, фикс, зелёный.

## Плохо
Правка наугад.

## Как проверить
В истории тест падал.
