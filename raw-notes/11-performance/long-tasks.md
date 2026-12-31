---
id: long-tasks
title: "Split tasks longer than 50 ms"
category: 11-performance
kind: do
tags: ["performance", "js"]
links: ["inp-200"]
sources: ["https://web.dev/articles/optimize-long-tasks"]
---

## Rule
Yield the thread: `scheduler.yield()` with a `setTimeout` fallback.

## Why
While a task runs, a click waits.

## Good
Yield every 50 ms in a loop.

## Bad
One 400 ms loop.

## How to check
Performance panel, red long tasks.
