---
id: reflow-320
title: "No horizontal scroll at 320px"
category: 02-layout
kind: do
tags: ["layout", "a11y"]
links: ["mobile-first-scope", "zoom-200"]
sources: ["https://www.w3.org/TR/WCAG22/#reflow"]
---

## Rule
Content reflows at 320 CSS px width; exceptions only for maps, tables and other two-dimensional content.

## Why
This is WCAG 1.4.10; 400% zoom looks the same.

## Good
A wide table scrolls inside its own wrapper.

## Bad
The whole page moves sideways.

## How to check
DevTools, width 320: `document.documentElement.scrollWidth <= 320`.
