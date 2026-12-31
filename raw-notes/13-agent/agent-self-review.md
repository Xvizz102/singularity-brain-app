---
id: agent-self-review
title: "Reread your diff"
category: 13-agent
kind: do
tags: ["agent", "review"]
links: ["review-looks-for", "agent-fresh-reviewer"]
sources: []
---

## Rule
Before reporting, go through the whole `git diff`.

## Why
Catches debug junk and stray files.

## Good
Removed `console.log`.

## Bad
`.env` ended up in the PR.

## How to check
`git status` and `git diff` before commit.

## Source
Heuristic or team practice, not confirmed by a primary source.
