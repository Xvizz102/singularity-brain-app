---
id: files-list-then-read
title: "List and search first, then read"
category: 23-agent-search
kind: do
tags: ["search", "files"]
links: ["files-read-window", "code-find-by-name"]
sources: []
---

## Rule
File list, content search, read the found fragment.

## Why
Reading everything clogs the context.

## Good
`rg -n '^## ' docs.md`, then `sed -n '40,80p' docs.md`.

## Bad
`cat` on a 20,000-line file.

## How to check
Before reading a big file you have the line number you need.

## Source
Heuristic or team practice, not confirmed by a primary source.
