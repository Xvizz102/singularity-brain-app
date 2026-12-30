---
id: mobile-first-scope
title: "Start with the narrow screen"
category: 01-start
kind: do
tags: ["start", "responsive"]
links: ["breakpoints", "reflow-320"]
sources: ["https://www.w3.org/TR/WCAG22/#reflow"]
---

## Rule
Lay out for 320 CSS px first, then extend to tablet and desktop.

## Why
WCAG requires no loss at 320 CSS px width, and narrowing a finished desktop layout is harder.

## Good
One column; add the grid via `min-width`.

## Bad
Fixed 1200px width and horizontal scroll on a phone.

## How to check
Open at 320px: no horizontal scroll, no clipped actions.
