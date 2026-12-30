---
id: line-height
title: "Line height about 1.5 in body text"
category: 03-typography
kind: do
tags: ["typography", "a11y"]
links: ["text-spacing", "line-length"]
sources: ["https://www.w3.org/TR/WCAG22/#text-spacing"]
---

## Rule
Paragraphs `line-height` 1.4-1.6, large headings 1.1-1.25.

## Why
WCAG 1.4.12 requires that nothing breaks at line-height 1.5.

## Good
`p { line-height: 1.5 }`.

## Bad
`line-height: 1` on a paragraph.

## How to check
Force 1.5: blocks do not overlap.
