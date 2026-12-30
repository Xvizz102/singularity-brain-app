---
id: no-sleep-in-tests
title: "No sleep in tests"
category: 12-testing
kind: dont
tags: ["testing", "ai-slop"]
links: ["e2e-web-first"]
sources: ["https://playwright.dev/docs/best-practices"]
---

## Rule
Wait for a condition, not for time.

## Why
Slow and still flaky.

## Good
Waiting for text.

## Bad
`waitForTimeout(3000)`.

## How to check
grep `waitForTimeout|sleep`.
