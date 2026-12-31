---
id: agent-context-file
title: "Short CLAUDE.md"
category: 13-agent
kind: do
tags: ["agent", "docs"]
links: ["agent-follow-conventions"]
sources: ["https://code.claude.com/docs/en/best-practices"]
---

## Rule
Only what cannot be understood from the code: commands, pitfalls; under 200 lines.

## Why
A long file stops being followed.

## Good
"Tests: `make t`. Do not touch `gen/`".

## Bad
A retelling of the whole folder structure.

## How to check
For every line: would the agent figure this out itself.
