---
id: zoom-200
title: "Works at 200% zoom"
category: 08-accessibility
kind: do
tags: ["a11y"]
links: ["relative-units", "reflow-320"]
sources: ["https://www.w3.org/TR/WCAG22/#resize-text"]
---

## Rule
Zoom is not disabled and does not break functions.

## Why
WCAG 1.4.4.

## Good
`<meta name="viewport" content="width=device-width, initial-scale=1">`.

## Bad
`maximum-scale=1`.

## How to check
Ctrl and + up to 200%.
