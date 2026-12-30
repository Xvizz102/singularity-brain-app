---
id: kb-pick-tool
title: "Pick the knowledge tool by the question"
category: 23-agent-search
kind: do
tags: ["search", "knowledge-base", "mcp"]
links: ["kb-run-brief", "kb-checklist-trap", "kb-cite-id"]
sources: ["https://modelcontextprotocol.io/specification/2025-06-18/server/tools"]
---

## Rule
Do not know the sections: `list_categories`. Looking for a rule: `search_knowledge`. Know the id: `get_note`. Before handing over: `get_checklist`.

## Why
Search returns only the start of the text; the full rule is in `get_note`.

## Good
`search_knowledge {"query":"CSRF"}`, then `get_note {"id":"csrf-protection"}`.

## Bad
Applying a rule from the first 200 characters of the results.

## How to check
Every applied rule was read via `get_note` or `brief`.
