---
id: agent-hard-rules-hooks
title: "Enforce hard bans mechanically"
category: 13-agent
kind: do
tags: ["agent", "process"]
links: ["agent-confirm-irreversible"]
sources: ["https://code.claude.com/docs/en/best-practices"]
---

## Rule
What must not be broken goes into hooks and deny rules, not only into text.

## Why
Text is a request.

## Good
A hook blocks push to main.

## Bad
"PLEASE NEVER" in caps.

## How to check
Try to break it.
