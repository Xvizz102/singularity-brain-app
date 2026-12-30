---
id: kb-checklist-trap
title: "Empty checklist reply: pick from available"
category: 23-agent-search
kind: do
tags: ["search", "knowledge-base"]
links: ["kb-pick-tool", "kb-empty-result"]
sources: []
---

## Rule
If `get_checklist` returned not an array but `{checklists: [], message, available}`, pick a topic from `available` and repeat with `category`.

## Why
There is nothing for your `task` or `category`; the server does not substitute an unrelated checklist.

## Good
`{"task":"qqqzzz"}` gave empty `checklists`, followed by `{"category":"10-security"}`.

## Bad
Treating empty `checklists` as a passed check.

## How to check
At the end of the task a checklist with a fitting title is gone through, or it is stated that there is none.

## Source
Heuristic or team practice, not confirmed by a primary source.
