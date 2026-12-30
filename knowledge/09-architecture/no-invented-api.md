---
id: no-invented-api
title: "Do not write APIs from memory"
category: 09-architecture
kind: dont
tags: ["code", "ai-slop", "agent"]
links: ["agent-read-first", "verify-dependency-exists"]
sources: []
---

## Rule
Check the method and parameter in the docs or types of the installed version.

## Why
Models confidently invent options.

## Good
Opened `node_modules/<pkg>/*.d.ts`.

## Bad
`fs.readFile(path, { retry: 3 })`.

## How to check
`tsc` and one real run.

## Source
Heuristic or team practice, not confirmed by a primary source.
