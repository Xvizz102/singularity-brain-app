---
id: code-narrow-scope
title: "Narrow by path and type"
category: 23-agent-search
kind: do
tags: ["search", "code"]
links: ["code-find-by-name", "code-stop-rule"]
sources: ["https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md"]
---

## Rule
`-g '*.md'`, `-t ts`, path at the end; `-l` file names only, `-c` counts.

## Why
A thousand output lines eat the context.

## Good
`rg -l 'kind: dont' knowledge -g '*.md'`.

## Bad
`grep -r . /`.

## How to check
Output fits on a screen or is reduced to a file list.
