---
id: paginate-lists
title: "Big lists in pages"
category: 11-performance
kind: do
tags: ["performance", "data"]
links: ["inp-200", "no-n-plus-one"]
sources: []
---

## Rule
Pagination or virtualization; an API with a limit.

## Why
10,000 nodes slow everything down.

## Good
`limit=50&cursor=...`.

## Bad
Return the whole table.

## How to check
Seed 100,000 records.

## Source
Heuristic or team practice, not confirmed by a primary source.
