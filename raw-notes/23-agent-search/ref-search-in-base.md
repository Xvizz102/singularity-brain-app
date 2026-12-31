---
id: ref-search-in-base
title: "Search reference: a rule in the base"
category: 23-agent-search
kind: reference
tags: ["reference", "search"]
links: ["kb-task-to-query", "kb-pick-tool", "kb-broad-result", "kb-cite-id"]
sources: []
---

## Question
"Building a login form. What must not be forgotten?"

## Steps
1. `run_script {"name":"brief","params":{"task":"форма входа"}}`. If `run_script` is unavailable, do the following by hand.
2. `search_knowledge {"query":"пароль"}`: results include `auth-password-rules`, `accessible-auth`, `uniform-auth-errors`, `ref-login`.
3. `search_knowledge {"query":"форма входа","kind":"reference","limit":3}`: `ref-search-in-base`, `ref-form`, `ref-login`.
4. `get_note {"id":"ref-login"}` and `get_note {"id":"uniform-auth-errors"}`.

## Answer
One error for wrong login and password (`uniform-auth-errors`), do not block password paste (`accessible-auth`), take `ref-login` as the model. Source: base notes and the links in their `sources`.

## How to check
Every named id opens via `get_note`.
