---
id: kb-task-to-query
title: "Split the task into short queries"
category: 23-agent-search
kind: do
tags: ["search", "knowledge-base"]
links: ["kb-short-stems", "kb-pick-tool", "define-user-and-task"]
sources: []
---

## Rule
Write down 2-4 objects of the task (screen, action, risk) and search each separately.

## Why
Query words are joined with "or", so a long phrase pulls random notes.

## Good
`search_knowledge {"query":"пароль"}`, then `{"query":"форма","kind":"do"}`.

## Bad
`{"query":"как сделать чтобы было красиво"}`: release rollback and gamepad mixed together.

## How to check
The first three results relate to the task.

## Source
Heuristic or team practice, not confirmed by a primary source.
