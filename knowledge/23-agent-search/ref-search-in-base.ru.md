---
title: "Эталон поиска: правило в базе"
---

## Вопрос
«Делаю форму входа. Что нельзя забыть?»

## Ход
1. `run_script {"name":"brief","params":{"task":"форма входа"}}`. Если `run_script` недоступен, дальше то же самое руками.
2. `search_knowledge {"query":"пароль"}`: в выдаче `auth-password-rules`, `accessible-auth`, `uniform-auth-errors`, `ref-login`.
3. `search_knowledge {"query":"форма входа","kind":"reference","limit":3}`: `ref-search-in-base`, `ref-form`, `ref-login`.
4. `get_note {"id":"ref-login"}` и `get_note {"id":"uniform-auth-errors"}`.

## Ответ
Одна ошибка на неверный логин и пароль (`uniform-auth-errors`), вставку пароля не блокировать (`accessible-auth`), за образец взять `ref-login`. Источник: заметки базы и ссылки в их `sources`.

## Как проверить
Каждый названный id открывается через `get_note`.
