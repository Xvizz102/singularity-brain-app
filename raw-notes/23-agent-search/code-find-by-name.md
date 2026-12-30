---
id: code-find-by-name
title: "By name: files first, then lines"
category: 23-agent-search
kind: do
tags: ["search", "code"]
links: ["code-narrow-scope", "code-find-callers"]
sources: ["https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md"]
---

## Rule
`rg --files | rg -i имя` for files, `rg -n 'имя'` for locations.

## Why
A list is cheaper than reading.

## Good
`rg --files knowledge | rg -i login` finds `ref-login.md`.

## Bad
Opening folders one by one.

## How to check
There is a candidate list before reading.
