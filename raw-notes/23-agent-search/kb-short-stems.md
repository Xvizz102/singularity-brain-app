---
id: kb-short-stems
title: "Search by word stem and in two languages"
category: 23-agent-search
kind: do
tags: ["search", "knowledge-base"]
links: ["kb-task-to-query", "kb-empty-result"]
sources: []
---

## Rule
Write "отступ", not the long form; try terms in Russian and in English.

## Why
Search matches by word start with small typos and trims common endings; it does not know synonyms.

## Good
`{"query":"отступ"}` finds `spacing-scale` first; for passwords both `пароль` and `password`.

## Bad
One query in one language and the conclusion "not in the base".

## How to check
Compare the results of the two languages: the id sets differ.

## Source
Heuristic or team practice, not confirmed by a primary source.
