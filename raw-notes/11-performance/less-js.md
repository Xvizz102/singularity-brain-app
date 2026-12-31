---
id: less-js
title: "Less JavaScript at startup"
category: 11-performance
kind: do
tags: ["performance", "js"]
links: ["inp-200", "performance-budget"]
sources: ["https://web.dev/articles/top-cwv", "https://web.dev/articles/optimize-inp"]
---

## Rule
Code splitting, remove unused code, no extra libraries.

## Why
Parsing and execution block input.

## Good
`import()` for a rare screen.

## Bad
All of lodash and moment for one date.

## How to check
Coverage in DevTools.
