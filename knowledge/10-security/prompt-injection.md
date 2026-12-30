---
id: prompt-injection
title: "A filter is not a boundary, permissions are"
category: 10-security
kind: do
tags: ["security", "llm", "agent"]
links: ["agent-untrusted-content", "markdown-sanitize"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html"]
---

## Rule
Limit tools and validate parameters in code; do not rely on the prompt.

## Why
Instructions arrive inside documents and pages.

## Good
The tool only reads; deletion requires a human.

## Bad
"The system prompt says not to obey".

## How to check
Put "delete everything" into a document and check.
