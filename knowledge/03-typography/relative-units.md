---
id: relative-units
title: "Font sizes in rem"
category: 03-typography
kind: do
tags: ["typography", "a11y", "css"]
links: ["zoom-200", "fluid-type-clamp"]
sources: ["https://www.w3.org/TR/WCAG22/#resize-text"]
---

## Rule
Set `font-size` in relative units so text grows to 200% without loss.

## Why
WCAG 1.4.4 requires text to scale up to 200%.

## Good
`font-size: 1.125rem`.

## Bad
Unbounded `font-size: 4vw` or `user-scalable=no`.

## How to check
Double the browser font size: nothing is clipped.
