---
id: two-fonts-max
title: "No more than two typefaces"
category: 03-typography
kind: do
tags: ["typography", "performance"]
links: ["font-loading", "performance-budget"]
sources: ["https://web.dev/articles/performance-budgets-101"]
---

## Rule
One for the interface, if needed a second for headings or code; minimum of weights.

## Why
Every font file costs traffic; keep the number of web fonts in budget.

## Good
Inter 400/600 and a monospace.

## Bad
Four families with five weights each.

## How to check
Count font requests in the Network tab.
