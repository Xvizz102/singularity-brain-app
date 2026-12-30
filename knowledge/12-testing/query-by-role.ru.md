---
title: "Ищи элементы по роли и имени"
---

## Правило
`getByRole`, `getByLabelText`; `data-testid` в крайнем случае.

## Почему
Тест заодно проверяет доступность.

## Хорошо
`getByRole('button',{name:'Войти'})`.

## Плохо
`.btn-primary > span:nth-child(2)`.

## Как проверить
grep по CSS-селекторам в тестах.
