---
id: query-by-role
title: "Ищи элементы по роли и имени"
category: 12-testing
kind: do
tags: ["testing", "a11y"]
links: ["name-role-value", "e2e-web-first"]
sources: ["https://testing-library.com/docs/queries/about/", "https://playwright.dev/docs/best-practices"]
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
