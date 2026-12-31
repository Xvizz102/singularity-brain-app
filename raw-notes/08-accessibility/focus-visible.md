---
id: focus-visible
title: "Focus is visible"
category: 08-accessibility
kind: do
tags: ["a11y", "keyboard", "css"]
links: ["nontext-contrast", "focus-not-obscured"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/CSS/:focus-visible", "https://www.w3.org/TR/WCAG22/#focus-visible"]
---

## Rule
Style via `:focus-visible` with contrast of at least 3:1.

## Why
WCAG 2.4.7: without a ring the keyboard cannot be used.

## Good
`:focus-visible { outline: 2px solid var(--focus) }`.

## Bad
`*:focus { outline: none }`.

## How to check
`grep -r "outline: *none"` and walk through with Tab.
