---
id: performance-budget
title: "Budget in CI"
category: 11-performance
kind: do
tags: ["performance", "process"]
links: ["less-js", "two-fonts-max"]
sources: ["https://web.dev/articles/performance-budgets-101"]
---

## Rule
Limits on JS and image size, number of fonts and third-party requests; the build fails when exceeded.

## Why
Without a limit everything grows.

## Good
Lighthouse CI or bundlesize.

## Bad
"We'll optimize later".

## How to check
CI shows the bundle size.
