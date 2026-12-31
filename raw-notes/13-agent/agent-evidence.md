---
id: agent-evidence
title: "Show output, not words"
category: 13-agent
kind: do
tags: ["agent"]
links: ["agent-define-done", "agent-report-honestly"]
sources: ["https://code.claude.com/docs/en/best-practices"]
---

## Rule
The report has the command and the result.

## Why
"All tests passed" without output cannot be verified.

## Good
"`npm test`: 41 passed, 0 failed".

## Bad
"Everything is tested".

## How to check
Every claim has evidence.
