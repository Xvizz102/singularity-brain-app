---
id: line-length
title: "Line of 45-75 characters"
category: 03-typography
kind: do
tags: ["typography", "layout"]
links: ["line-height", "no-centered-everything"]
sources: []
---

## Rule
Limit paragraph width, for example `max-width: 65ch`.

## Why
On a long line the eye loses the start of the next one. This is a typographic heuristic.

## Good
`.prose { max-width: 65ch }`.

## Bad
A paragraph spanning the whole monitor.

## How to check
Count the characters per line on a wide screen.

## Source
Heuristic or team practice, not confirmed by a primary source.
