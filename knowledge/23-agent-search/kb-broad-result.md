---
id: kb-broad-result
title: "Broad results: narrow with a filter"
category: 23-agent-search
kind: do
tags: ["search", "knowledge-base"]
links: ["kb-task-to-query"]
sources: []
---

## Rule
Add `category` or `kind`, lower `limit` (default 10, maximum 30).

## Why
Nobody applies twenty notes.

## Good
`{"query":"форма входа","kind":"reference","limit":3}` gives `ref-search-in-base`, `ref-form`, `ref-login`.

## Bad
`limit: 30` and reading everything.

## How to check
No more than a few of the closest are taken into work.

## Source
Heuristic or team practice, not confirmed by a primary source.
