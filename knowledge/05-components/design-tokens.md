---
id: design-tokens
title: "Tokens instead of magic values"
category: 05-components
kind: do
tags: ["components", "tokens", "design-system"]
links: ["spacing-scale", "semantic-tokens"]
sources: []
---

## Rule
Color, spacing, radius, shadow, duration come from tokens.

## Why
Otherwise every component lives its own life.

## Good
`border-radius: var(--radius-md)`.

## Bad
Radii 4, 6, 10, 12, 14 mixed.

## How to check
A linter for raw values.

## Source
Heuristic or team practice, not confirmed by a primary source.
