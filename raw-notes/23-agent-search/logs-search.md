---
id: logs-search
title: "In a log, find the first error and its surroundings"
category: 23-agent-search
kind: do
tags: ["search", "logs", "debug"]
links: ["code-find-by-error", "no-sensitive-logs"]
sources: []
---

## Rule
`rg -n -i 'error|fatal' app.log | head`, then `-C5` around the first; `tail` for recent.

## Why
The last error is often a consequence of the first.

## Good
`rg -n -C5 -m1 -i 'error' app.log`.

## Bad
Reading the log from the top in full.

## How to check
The first error by time is named.

## Source
Heuristic or team practice, not confirmed by a primary source.
