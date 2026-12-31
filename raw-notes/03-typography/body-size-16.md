---
id: body-size-16
title: "Body text 16px or larger"
category: 03-typography
kind: do
tags: ["typography", "a11y"]
links: ["min-text-size", "type-scale"]
sources: []
---

## Rule
On the web, base text is at least 1rem.

## Why
Smaller text takes effort to read, and inputs under 16px trigger zoom in iOS Safari.

## Good
`body { font-size: 1rem }`.

## Bad
12px gray paragraphs.

## How to check
Computed size of `p` and `input`.

## Source
Heuristic or team practice, not confirmed by a primary source.
