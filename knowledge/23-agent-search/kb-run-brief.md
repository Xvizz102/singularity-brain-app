---
id: kb-run-brief
title: "Run brief for a new task"
category: 23-agent-search
kind: do
tags: ["search", "knowledge-base", "mcp"]
links: ["kb-pick-tool"]
sources: []
---

## Rule
`run_script {"name":"brief","params":{"task":"форма входа"}}` instead of a dozen calls.

## Why
Returns a "do, don't, checklist" digest in one reply.

## Good
One call at the start of the task, disputed points read further via `get_note`.

## Bad
13 separate calls. Or waiting for `brief` when `run_script` is not in the tool list: scripts are off by default for external agents.

## How to check
There is a `brief` call at the start of the task, or an explanation why it is unavailable.

## Source
Heuristic or team practice, not confirmed by a primary source.
