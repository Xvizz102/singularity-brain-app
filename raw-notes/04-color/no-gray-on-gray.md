---
id: no-gray-on-gray
title: "No pale text on a pale background"
category: 04-color
kind: dont
tags: ["color", "ai-slop", "a11y"]
links: ["text-contrast"]
sources: ["https://www.w3.org/TR/WCAG22/#contrast-minimum"]
---

## Rule
"Elegant" light gray still has to reach 4.5:1.

## Why
Unreadable in sunlight and with low vision.

## Good
Secondary text `#57606a` on white.

## Bad
`#b0b0b0` on `#f7f7f7`.

## How to check
axe or Lighthouse: contrast.
