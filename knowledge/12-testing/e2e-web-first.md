---
id: e2e-web-first
title: "Auto-retrying expectations"
category: 12-testing
kind: do
tags: ["testing", "e2e"]
links: ["no-sleep-in-tests"]
sources: ["https://playwright.dev/docs/best-practices"]
---

## Rule
`await expect(locator).toBeVisible()`.

## Why
A one-shot check is flaky.

## Good
`await expect(msg).toHaveText('Готово')`.

## Bad
`expect(await el.isVisible()).toBe(true)`.

## How to check
The `no-floating-promises` lint rule.
