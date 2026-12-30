---
id: no-fake-fallback
title: "Do not replace a failure with made-up data"
category: 09-architecture
kind: dont
tags: ["code", "ai-slop", "errors"]
links: ["no-swallowed-errors"]
sources: []
---

## Rule
On error show the error, not a mock or an empty list.

## Why
Everything "works" while the data is false.

## Good
An error state with retry.

## Bad
`return data ?? DEMO_USERS`.

## How to check
Turn the network off.

## Source
Heuristic or team practice, not confirmed by a primary source.
