---
id: consistent-style
title: "The linter sets the style"
category: 09-architecture
kind: do
tags: ["code", "process"]
links: ["named-exports", "agent-follow-conventions"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Rule
Formatter and linter in CI; mass reformatting as a separate commit.

## Why
Style arguments hide the meaning of a diff.

## Good
`npm run lint` in CI.

## Bad
A feature together with reformatting the whole file.

## How to check
The diff contains only meaningful lines.
