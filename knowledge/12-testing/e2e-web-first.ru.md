---
title: "Ожидания с автоповтором"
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
