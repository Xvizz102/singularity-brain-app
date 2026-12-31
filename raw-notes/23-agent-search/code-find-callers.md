---
id: code-find-callers
title: "Find all callers before editing"
category: 23-agent-search
kind: do
tags: ["search", "code"]
links: ["code-find-by-name", "small-changes"]
sources: ["https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md", "https://docs.github.com/en/search-github/github-code-search/understanding-github-code-search-syntax"]
---

## Rule
`rg -nF 'имя('` and `rg -n -w 'имя'` across the whole repository, tests and configs included.

## Why
A missed call breaks after merge.

## Good
`rg -nF 'loadKnowledge(' src tests scripts`.

## Bad
Changing a signature after looking at one file.

## How to check
The number of places found equals the number checked.
