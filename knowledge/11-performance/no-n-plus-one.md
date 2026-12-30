---
id: no-n-plus-one
title: "No queries in a loop"
category: 11-performance
kind: dont
tags: ["performance", "database", "ai-slop"]
links: ["paginate-lists"]
sources: []
---

## Rule
One query with a join or `in (...)`.

## Why
100 rows give 101 queries.

## Good
`where author_id = any($1)`.

## Bad
`for (p of posts) await getAuthor(p)`.

## How to check
Turn on the SQL log and count.

## Source
Heuristic or team practice, not confirmed by a primary source.
