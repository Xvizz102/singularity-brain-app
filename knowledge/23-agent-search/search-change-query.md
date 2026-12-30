---
id: search-change-query
title: "Do not repeat the same query"
category: 23-agent-search
kind: dont
tags: ["search", "ai-slop"]
links: ["kb-empty-result", "code-stop-rule"]
sources: []
---

## Rule
After a failure change the words, the source or the tool.

## Why
The same input gives the same output.

## Good
Full phrase, then a piece of the error, then issues.

## Bad
Five identical calls in a row.

## How to check
History has no two identical failed queries.

## Source
Heuristic or team practice, not confirmed by a primary source.
