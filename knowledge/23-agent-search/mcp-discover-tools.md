---
id: mcp-discover-tools
title: "MCP: tool list and schema first"
category: 23-agent-search
kind: do
tags: ["search", "mcp"]
links: ["kb-pick-tool", "agent-untrusted-content"]
sources: ["https://modelcontextprotocol.io/specification/2025-06-18/server/tools"]
---

## Rule
Take names and parameters from the tool list; a narrow query with `limit` and filters; read `isError` and fix the arguments.

## Why
Guessed names and fields do not work.

## Good
`get_note` returned `isError`: find the id via `search_knowledge`.

## Bad
Inventing a `find_rule` tool.

## How to check
Every call matches the declared schema.
