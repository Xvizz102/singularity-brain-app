---
id: font-loading
title: "Fonts in WOFF2 with font-display"
category: 03-typography
kind: do
tags: ["typography", "performance"]
links: ["cls-reserve-space", "two-fonts-max"]
sources: ["https://web.dev/articles/font-best-practices"]
---

## Rule
WOFF2, subsetting, `font-display: swap` or `optional`, `size-adjust` for the fallback.

## Why
By default a browser may hide text for up to 3 seconds.

## Good
`@font-face { font-display: optional }`.

## Bad
An 800 KB TTF without `font-display`.

## How to check
Throttling in DevTools: text is visible immediately.
