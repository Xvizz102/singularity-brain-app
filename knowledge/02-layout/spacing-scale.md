---
id: spacing-scale
title: "Spacing only from the scale"
category: 02-layout
kind: do
tags: ["layout", "tokens"]
links: ["proximity-grouping", "design-tokens"]
sources: []
---

## Rule
All spacing values come from one scale, for example 4, 8, 12, 16, 24, 32, 48.

## Why
Arbitrary values give a jittery rhythm visible even without a ruler.

## Good
`gap: var(--space-4)`.

## Bad
`margin: 13px 0 27px 11px`.

## How to check
Search the CSS for spacing values outside the scale.

## Source
Heuristic or team practice, not confirmed by a primary source.
