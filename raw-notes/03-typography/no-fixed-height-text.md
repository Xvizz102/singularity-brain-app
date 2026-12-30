---
id: no-fixed-height-text
title: "Do not fix the height of text blocks"
category: 03-typography
kind: dont
tags: ["typography", "css"]
links: ["text-spacing", "long-strings"]
sources: ["https://www.w3.org/TR/WCAG22/#text-spacing"]
---

## Rule
Use `min-height`, not `height`, for blocks with text.

## Why
Translation, zoom and spacing make text larger.

## Good
`min-height: 2.75rem`.

## Bad
`height: 40px; overflow: hidden`.

## How to check
200% zoom and the longest translation.
