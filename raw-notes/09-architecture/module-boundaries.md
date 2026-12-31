---
id: module-boundaries
title: "Logic separate from UI and I/O"
category: 09-architecture
kind: do
tags: ["code", "architecture"]
links: ["no-speculative-abstractions", "test-public-interface"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Rule
Calculations in pure functions, side effects at the edges.

## Why
Testable without a browser or database.

## Good
`calcTotal(items)` separate from the component.

## Bad
A 600-line component with fetch and formulas.

## How to check
Can the rule be tested without rendering.
