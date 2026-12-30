---
id: breakpoints
title: "Put breakpoints where content breaks"
category: 02-layout
kind: do
tags: ["layout", "responsive"]
links: ["size-classes", "container-queries"]
sources: []
---

## Rule
Add a breakpoint when the layout starts hurting readability, not for a specific phone.

## Why
There are too many devices to enumerate.

## Good
Cards wrap via `grid-template-columns: repeat(auto-fit, minmax(16rem,1fr))`.

## Bad
Five media queries for five phone models.

## How to check
Drag the window slowly: no width where things are squashed or stretched.

## Source
Heuristic or team practice, not confirmed by a primary source.
