---
id: code-git-history
title: "When and why: git history"
category: 23-agent-search
kind: do
tags: ["search", "code", "git"]
links: ["code-find-by-error", "agent-root-cause"]
sources: ["https://git-scm.com/book/en/v2/Git-Tools-Searching", "https://git-scm.com/docs/git-log", "https://git-scm.com/docs/git-blame"]
---

## Rule
`git log -S'строка'` where the occurrence count changed, `-G'regex'` where lines changed, `-L:функция:файл` function history, `git blame -L 10,20 файл`.

## Why
The reason is often written in the commit.

## Good
`git log -S'categories.json' --oneline`.

## Bad
Rewriting a strange line without learning why it is that way.

## How to check
The commit that added it is named.
