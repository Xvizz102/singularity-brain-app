---
id: e2e-web-first
title: "Ожидания с автоповтором"
category: 12-testing
kind: do
tags: ["testing", "e2e"]
links: ["no-sleep-in-tests"]
sources: ["https://playwright.dev/docs/best-practices"]
---

## Правило
`await expect(locator).toBeVisible()`.

## Почему
Одноразовая проверка мигает.

## Хорошо
`await expect(msg).toHaveText('Готово')`.

## Плохо
`expect(await el.isVisible()).toBe(true)`.

## Как проверить
Линтер `no-floating-promises`.
