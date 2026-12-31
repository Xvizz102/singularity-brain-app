---
id: agent-follow-conventions
title: "Take project rules from its files"
category: 13-agent
kind: do
tags: ["agent"]
links: ["consistent-style", "agent-read-first"]
sources: ["https://code.claude.com/docs/en/best-practices"]
---

## Rule
Read CLAUDE.md, README, linter configs; take commands from there.

## Why
Your own habits break someone else's project.

## Good
Used `pnpm` because there is `pnpm-lock.yaml`.

## Bad
`npm install` on top.

## How to check
No new tools without a reason.
